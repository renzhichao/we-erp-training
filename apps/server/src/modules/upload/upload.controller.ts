import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadService } from './upload.service';
import { FileRelationService } from './file-relation.service';
import { ReorderDto } from './dto/file-relation.dto';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/upload')
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    private readonly fileRelationService: FileRelationService,
  ) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('entityType') entityType?: string,
    @Body('entityId') entityId?: string,
  ) {
    return this.uploadService.upload(file, entityType, entityId);
  }

  @Get('entity/:entityType/:entityId')
  async getFilesByEntity(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.uploadService.getFilesByEntity(entityType, entityId);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.uploadService.deleteFile(id);
  }

  @Post('reorder')
  async reorder(@Body() dto: ReorderDto) {
    return this.fileRelationService.reorder(dto.fileIds);
  }
}
