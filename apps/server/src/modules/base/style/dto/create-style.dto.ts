import { IsNotEmpty, IsString, IsOptional, Length, IsUUID } from 'class-validator';

export class CreateStyleDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  name!: string;

  @IsString()
  @IsOptional()
  @Length(2, 50)
  code?: string;

  @IsUUID('4')
  @IsOptional()
  categoryId?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsOptional()
  attributes?: Record<string, unknown>;

  @IsString()
  @IsOptional()
  status?: string;
}
