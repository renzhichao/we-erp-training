import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min, IsString, IsUUID } from 'class-validator';

export class StyleQueryDto {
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
  keyword?: string;

  @IsUUID('4')
  @IsOptional()
  categoryId?: string;
}
