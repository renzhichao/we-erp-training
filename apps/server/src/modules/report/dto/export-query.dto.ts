import { Type } from 'class-transformer';
import { IsString, IsOptional, IsDate, IsIn } from 'class-validator';

export class ExportQueryDto {
  @IsString()
  @IsOptional()
  @IsIn(['excel', 'pdf'])
  format?: string = 'excel';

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

  @IsString()
  @IsOptional()
  year?: string;
}
