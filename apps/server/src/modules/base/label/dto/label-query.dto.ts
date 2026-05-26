import { IsOptional, IsEnum, IsString, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { LabelType, LabelStatus } from './create-label.dto';

export class LabelQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  pageSize?: number;

  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsEnum(LabelType)
  type?: LabelType;

  @IsOptional()
  @IsEnum(LabelStatus)
  status?: LabelStatus;
}