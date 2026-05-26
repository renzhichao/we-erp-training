import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import { FileEntity } from './entities/file.entity';
import { FileRelationService } from './file-relation.service';

@Injectable()
export class UploadService {
  private readonly s3: S3Client;
  private readonly ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/pdf',
  ];
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024;
  private readonly MAX_IMAGES_PER_ENTITY = 20;
  private readonly bucket: string;

  constructor(
    @InjectRepository(FileEntity)
    private readonly fileRepo: Repository<FileEntity>,
    private readonly fileRelationService: FileRelationService,
    private readonly config: ConfigService,
  ) {
    this.s3 = new S3Client({
      region: 'auto',
      endpoint: this.config.get('S3_ENDPOINT', 'http://localhost:9000'),
      credentials: {
        accessKeyId: this.config.get('S3_ACCESS_KEY', 'minioadmin'),
        secretAccessKey: this.config.get('S3_SECRET_KEY', 'minioadmin'),
      },
      forcePathStyle: true,
    });
    this.bucket = this.config.get('S3_BUCKET', 'we-erp-uploads');
  }

  async upload(
    file: Express.Multer.File,
    entityType?: string,
    entityId?: string,
  ): Promise<FileEntity> {
    if (!this.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('不支持的文件类型');
    }
    if (file.size > this.MAX_FILE_SIZE) {
      throw new BadRequestException('文件大小超过 10MB 限制');
    }

    if (entityType && entityId) {
      const count = await this.fileRelationService.countByEntity(
        entityType,
        entityId,
      );
      if (count >= this.MAX_IMAGES_PER_ENTITY) {
        throw new BadRequestException(
          `每个${entityType}最多上传 ${this.MAX_IMAGES_PER_ENTITY} 张图片`,
        );
      }
    }

    const ext = path.extname(file.originalname);
    const filename = `${uuidv4()}${ext}`;
    const now = new Date();
    const datePath = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    const key = `uploads/${datePath}/${filename}`;

    await new Upload({
      client: this.s3,
      params: {
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      },
    }).done();

    let thumbnailUrl: string | undefined;
    if (file.mimetype.startsWith('image/')) {
      const thumbKey = `thumbnails/${datePath}/thumb_${filename}`;
      const thumbBuffer = await sharp(file.buffer)
        .resize(200, 200, { fit: 'cover' })
        .toBuffer();

      await new Upload({
        client: this.s3,
        params: {
          Bucket: this.bucket,
          Key: thumbKey,
          Body: thumbBuffer,
          ContentType: file.mimetype,
        },
      }).done();

      thumbnailUrl = `${this.getEndpoint()}/${this.bucket}/${thumbKey}`;
    }

    const fileEntity = this.fileRepo.create({
      filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      path: key,
      url: `${this.getEndpoint()}/${this.bucket}/${key}`,
      thumbnailUrl,
      bucket: this.bucket,
    });
    const saved = await this.fileRepo.save(fileEntity);

    if (entityType && entityId) {
      await this.fileRelationService.create({
        fileId: saved.id,
        entityType,
        entityId,
      });
    }

    return saved;
  }

  async getFile(id: string): Promise<FileEntity> {
    const file = await this.fileRepo.findOne({ where: { id } });
    if (!file) {
      throw new NotFoundException('文件不存在');
    }
    return file;
  }

  async deleteFile(id: string): Promise<void> {
    const file = await this.getFile(id);

    await this.fileRepo.softDelete(id);

    try {
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: file.path,
        }),
      );
      if (file.thumbnailUrl) {
        const thumbKey = file.thumbnailUrl.split(`${this.bucket}/`)[1];
        if (thumbKey) {
          await this.s3.send(
            new DeleteObjectCommand({
              Bucket: this.bucket,
              Key: thumbKey,
            }),
          );
        }
      }
    } catch {
      // ignore S3 deletion errors — soft delete has already happened
    }
  }

  async getFilesByEntity(
    entityType: string,
    entityId: string,
  ): Promise<FileEntity[]> {
    const relations = await this.fileRelationService.findByEntity(
      entityType,
      entityId,
    );
    return relations.map((r) => r.file);
  }

  private getEndpoint(): string {
    return this.config.get('S3_PUBLIC_ENDPOINT', 'http://localhost:9000');
  }
}
