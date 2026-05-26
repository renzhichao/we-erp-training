import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FileRelationEntity } from './entities/file-relation.entity';
import { CreateFileRelationDto } from './dto/file-relation.dto';

@Injectable()
export class FileRelationService {
  constructor(
    @InjectRepository(FileRelationEntity)
    private readonly relationRepo: Repository<FileRelationEntity>,
  ) {}

  async create(dto: CreateFileRelationDto): Promise<FileRelationEntity> {
    const maxSort = await this.relationRepo.maximum('sortOrder', {
      entityType: dto.entityType,
      entityId: dto.entityId,
    });
    return this.relationRepo.save(
      this.relationRepo.create({ ...dto, sortOrder: (maxSort || 0) + 1 }),
    );
  }

  async findByEntity(
    entityType: string,
    entityId: string,
  ): Promise<FileRelationEntity[]> {
    return this.relationRepo.find({
      where: { entityType, entityId },
      relations: ['file'],
      order: { sortOrder: 'ASC' },
    });
  }

  async countByEntity(
    entityType: string,
    entityId: string,
  ): Promise<number> {
    return this.relationRepo.count({ where: { entityType, entityId } });
  }

  async remove(id: string): Promise<void> {
    await this.relationRepo.delete(id);
  }

  async reorder(fileIds: string[]): Promise<void> {
    for (let i = 0; i < fileIds.length; i++) {
      await this.relationRepo.update(fileIds[i], { sortOrder: i + 1 });
    }
  }
}
