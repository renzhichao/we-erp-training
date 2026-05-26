import { IsOptional, IsString, Length, IsUUID, IsInt, Min, Max } from 'class-validator';

export class UpdateCategoryDto {
  @IsString()
  @IsOptional()
  @Length(2, 50)
  name?: string;

  @IsString()
  @IsOptional()
  @Length(2, 50)
  code?: string;

  @IsUUID('4')
  @IsOptional()
  parentId?: string;

  @IsInt()
  @Min(1)
  @Max(2)
  @IsOptional()
  level?: number;

  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;

  @IsString()
  @IsOptional()
  status?: string;
}
