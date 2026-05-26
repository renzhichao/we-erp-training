import { Type } from 'class-transformer';
import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsInt,
  IsArray,
  ValidateNested,
  Min,
} from 'class-validator';

export class SaleItemDto {
  @IsUUID()
  @IsNotEmpty()
  materialId!: string;

  @IsNumber()
  @Min(0)
  salePrice!: number;

  @IsNumber()
  @Min(0)
  discount!: number;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsInt()
  @IsOptional()
  sortOrder?: number;
}

export class CreateSaleDto {
  @IsUUID()
  @IsNotEmpty()
  customerId!: string;

  @IsUUID()
  @IsNotEmpty()
  warehouseId!: string;

  @IsString()
  @IsOptional()
  currency?: string = 'CNY';

  @IsNumber()
  @IsOptional()
  exchangeRate?: number = 1;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  @IsNotEmpty()
  items!: SaleItemDto[];
}
