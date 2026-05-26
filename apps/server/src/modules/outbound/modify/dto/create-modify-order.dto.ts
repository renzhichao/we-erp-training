import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateModifyOrderDto {
  @IsUUID()
  @IsNotEmpty()
  originalMaterialId!: string;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  cost?: number;

  @IsString()
  @IsOptional()
  notes?: string;
}
