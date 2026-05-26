import { IsArray, IsString, IsUUID, IsOptional } from 'class-validator';

export class CreateLabelItemDto {
  @IsUUID()
  labelId!: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  materialIds?: string[];

  @IsOptional()
  @IsString()
  batchNo?: string;

  @IsOptional()
  content?: Record<string, any>;
}