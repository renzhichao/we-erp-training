import { IsString, IsNotEmpty, IsEnum, IsOptional, IsNumber, IsObject } from 'class-validator';

export enum LabelType {
  HANG_TAG = 'hang_tag',
  PRICE_TAG = 'price_tag',
  BARCODE = 'barcode',
  CERTIFICATE = 'certificate',
  PACKAGE = 'package',
  INBOUND = 'inbound',
  OUTBOUND = 'outbound',
  STOCK_CHECK = 'stock_check',
}

export enum LabelOrientation {
  PORTRAIT = 'portrait',
  LANDSCAPE = 'landscape',
}

export enum LabelStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export class CreateLabelDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEnum(LabelType)
  type!: LabelType;

  @IsString()
  @IsNotEmpty()
  contentTemplate!: string;

  @IsOptional()
  @IsObject()
  variables?: Record<string, string>;

  @IsOptional()
  @IsNumber()
  width?: number;

  @IsOptional()
  @IsNumber()
  height?: number;

  @IsOptional()
  @IsEnum(LabelOrientation)
  orientation?: LabelOrientation;

  @IsOptional()
  @IsEnum(LabelStatus)
  status?: LabelStatus;

  @IsOptional()
  @IsString()
  remark?: string;
}