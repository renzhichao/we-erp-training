import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FileEntity } from './entities/file.entity';
import { FileRelationEntity } from './entities/file-relation.entity';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { FileRelationService } from './file-relation.service';

@Module({
  imports: [TypeOrmModule.forFeature([FileEntity, FileRelationEntity])],
  controllers: [UploadController],
  providers: [UploadService, FileRelationService],
  exports: [UploadService, FileRelationService],
})
export class UploadModule {}
