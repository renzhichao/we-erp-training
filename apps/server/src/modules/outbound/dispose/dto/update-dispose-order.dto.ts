import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { DisposeOrderItemDto } from './dispose-order-item.dto';

export class UpdateDisposeOrderDto {
  @IsString()
  @IsOptional()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DisposeOrderItemDto)
  @IsOptional()
  items?: DisposeOrderItemDto[];

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  totalAmount?: number;
}
