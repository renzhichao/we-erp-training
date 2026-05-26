import { Type } from 'class-transformer';
import { IsOptional, IsString, IsUUID, IsDate } from 'class-validator';

export class StockLogQueryDto {
  @IsUUID()
  @IsOptional()
  materialId?: string;

  @IsString()
  @IsOptional()
  action?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date;
}
