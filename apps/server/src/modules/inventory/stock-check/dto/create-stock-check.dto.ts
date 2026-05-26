import { IsUUID, IsOptional, IsString } from 'class-validator';

export class CreateStockCheckDto {
  @IsUUID()
  warehouseId!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
