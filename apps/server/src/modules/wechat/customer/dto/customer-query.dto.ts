import { Type } from 'class-transformer';
import { IsOptional, IsInt, Min } from 'class-validator';

export class CustomerQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number = 10;
}
