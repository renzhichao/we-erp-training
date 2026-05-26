import { Type } from 'class-transformer';
import { IsInt, Min, IsOptional, IsDate, IsString } from 'class-validator';

export class ReportQueryDto {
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

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date;

  @IsString()
  @IsOptional()
  categoryId?: string;

  @IsString()
  @IsOptional()
  vendorId?: string;

  @IsString()
  @IsOptional()
  warehouseId?: string;
}

export class YearQueryDto {
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  year?: number;
}
