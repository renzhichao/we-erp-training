import { Type } from 'class-transformer';
import {
  IsUUID,
  IsOptional,
  IsString,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { LendOrderItemDto } from './create-lend-order.dto';

export class UpdateLendOrderDto {
  @IsUUID()
  @IsOptional()
  vendorId?: string;

  @IsUUID()
  @IsOptional()
  warehouseId?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LendOrderItemDto)
  @IsOptional()
  items?: LendOrderItemDto[];
}
