import { Type } from 'class-transformer';
import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  ValidateNested,
  Min,
  IsDate,
} from 'class-validator';

export class LendOrderItemDto {
  @IsUUID()
  @IsNotEmpty()
  materialId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CreateLendOrderDto {
  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsUUID()
  @IsNotEmpty()
  warehouseId!: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  expectedReturnDate?: Date;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LendOrderItemDto)
  @IsNotEmpty()
  items!: LendOrderItemDto[];
}
