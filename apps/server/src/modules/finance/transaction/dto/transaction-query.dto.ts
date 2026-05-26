import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, IsString, IsDate, IsUUID } from 'class-validator';

export class TransactionQueryDto {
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
  type?: string;

  @IsString()
  @IsOptional()
  direction?: string;

  @IsUUID()
  @IsOptional()
  vendorId?: string;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date;
}
