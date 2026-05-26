import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, IsString, IsUUID } from 'class-validator';

export class StockCheckQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  pageSize?: number = 10;

  @IsString()
  @IsOptional()
  status?: string;

  @IsUUID()
  @IsOptional()
  warehouseId?: string;
}
