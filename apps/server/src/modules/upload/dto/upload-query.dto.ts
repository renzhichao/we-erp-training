import { IsOptional, IsString, IsUUID } from 'class-validator';

export class UploadQueryDto {
  @IsOptional()
  @IsString()
  entityType?: string;

  @IsOptional()
  @IsUUID()
  entityId?: string;
}
