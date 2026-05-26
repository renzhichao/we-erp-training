import {
  IsUUID,
  IsOptional,
  IsString,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CompleteModifyDto {
  @IsUUID()
  @IsOptional()
  newCategoryId?: string;

  @IsUUID()
  @IsOptional()
  newStyleId?: string;

  @IsString()
  @IsOptional()
  newName?: string;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  cost?: number;
}
