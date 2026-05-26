import { IsNotEmpty, IsString, IsOptional, Length, IsUUID, IsInt, Min, Max } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  code!: string;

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
