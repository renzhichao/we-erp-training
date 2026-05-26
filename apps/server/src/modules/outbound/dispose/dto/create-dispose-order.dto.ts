import { Type } from 'class-transformer';
import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsArray,
  IsIn,
  ValidateNested,
} from 'class-validator';
import { DisposeOrderItemDto } from './dispose-order-item.dto';

export class CreateDisposeOrderDto {
  @IsUUID()
  @IsNotEmpty()
  warehouseId!: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['SCRAP', 'DISCOUNT', 'DONATE', 'LOST'])
  disposeType!: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DisposeOrderItemDto)
  @IsNotEmpty()
  items!: DisposeOrderItemDto[];
}
