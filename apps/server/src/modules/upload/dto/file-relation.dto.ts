import { IsString, IsUUID, IsArray } from 'class-validator';

export class CreateFileRelationDto {
  @IsUUID()
  fileId!: string;

  @IsString()
  entityType!: string;

  @IsUUID()
  entityId!: string;
}

export class ReorderDto {
  @IsArray()
  @IsUUID('4', { each: true })
  fileIds!: string[];
}
