import { IsOptional, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export enum LabelItemStatus {
  PENDING = 'pending',
  PRINTED = 'printed',
  CANCELLED = 'cancelled',
}

export class UpdateLabelItemDto {
  @IsOptional()
  @IsEnum(LabelItemStatus)
  status?: LabelItemStatus;

  @IsOptional()
  @Type(() => Number)
  printCount?: number;

  @IsOptional()
  content?: Record<string, any>;
}