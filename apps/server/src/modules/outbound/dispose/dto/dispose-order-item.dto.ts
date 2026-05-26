import {
  IsUUID,
  IsNotEmpty,
  IsInt,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class DisposeOrderItemDto {
  @IsUUID()
  @IsNotEmpty()
  materialId!: string;

  @IsInt()
  @Type(() => Number)
  quantity!: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  unitPrice?: number;
}
