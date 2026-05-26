import {
  IsUUID,
  IsNotEmpty,
  IsInt,
  Min,
  IsNumber,
  IsString,
  IsOptional,
} from 'class-validator';

export class PurchaseOrderItemDto {
  @IsUUID()
  @IsNotEmpty()
  styleId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsInt()
  @IsOptional()
  sortOrder?: number;
}
