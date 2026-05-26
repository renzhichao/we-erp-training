import { Type } from 'class-transformer';
import {
  IsUUID,
  IsNotEmpty,
  IsInt,
  Min,
  IsArray,
  ValidateNested,
  IsOptional,
} from 'class-validator';

export class ReturnItemDto {
  @IsUUID()
  @IsNotEmpty()
  itemId!: string;

  @IsInt()
  @Min(0)
  quantity!: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  soldQuantity?: number;

  @IsUUID()
  @IsOptional()
  saleOrderId?: string;
}

export class ReturnItemsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReturnItemDto)
  @IsNotEmpty()
  items!: ReturnItemDto[];
}
