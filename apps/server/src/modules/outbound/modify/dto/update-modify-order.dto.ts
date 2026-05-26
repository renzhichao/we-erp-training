import {
  IsString,
  IsOptional,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateModifyOrderDto {
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  cost?: number;

  @IsString()
  @IsOptional()
  notes?: string;
}
