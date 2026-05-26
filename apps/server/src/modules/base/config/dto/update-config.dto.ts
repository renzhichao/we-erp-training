import {
  IsOptional,
  IsString,
  Length,
  IsInt,
  Min,
  IsObject,
} from 'class-validator';

export class UpdateConfigDto {
  @IsString()
  @IsOptional()
  @Length(2, 100)
  key?: string;

  @IsString()
  @IsOptional()
  value?: string;

  @IsString()
  @IsOptional()
  @Length(1, 50)
  groupName?: string;

  @IsString()
  @IsOptional()
  @Length(1, 100)
  label?: string;

  @IsString()
  @IsOptional()
  type?: string;

  @IsObject()
  @IsOptional()
  options?: Record<string, any>;

  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsString()
  @IsOptional()
  status?: string;
}
