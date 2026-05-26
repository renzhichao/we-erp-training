import { Type } from 'class-transformer';
import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';

export class InboundOrderItemDto {
  @IsUUID()
  @IsOptional()
  purchaseOrderItemId?: string;

  @IsUUID()
  @IsOptional()
  styleId?: string;

  @IsUUID()
  @IsNotEmpty()
  bigCateId!: string;

  @IsUUID()
  @IsNotEmpty()
  smallCateId!: string;

  @IsNumber()
  @Type(() => Number)
  quantity!: number;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  weight?: number;

  @IsNumber()
  @Type(() => Number)
  costPrice!: number;

  @IsString()
  @IsOptional()
  certNo?: string;

  @IsOptional()
  attributes?: Record<string, any>;

  @IsString()
  @IsOptional()
  remark?: string;
}

export class CreateInboundOrderDto {
  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsUUID()
  @IsOptional()
  purchaseOrderId?: string;

  @IsUUID()
  @IsNotEmpty()
  warehouseId!: string;

  @IsString()
  @IsOptional()
  inboundType?: string = 'purchase';

  @IsString()
  @IsOptional()
  currency?: string = 'CNY';

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  exchangeRate?: number = 1;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InboundOrderItemDto)
  @IsNotEmpty()
  items!: InboundOrderItemDto[];
}

export class UpdateInboundOrderDto {
  @IsUUID()
  @IsOptional()
  vendorId?: string;

  @IsUUID()
  @IsOptional()
  purchaseOrderId?: string;

  @IsUUID()
  @IsOptional()
  warehouseId?: string;

  @IsString()
  @IsOptional()
  currency?: string;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  exchangeRate?: number;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InboundOrderItemDto)
  @IsOptional()
  items?: InboundOrderItemDto[];
}
