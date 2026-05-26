import { IsOptional, IsString, Length, IsUUID } from 'class-validator';

export class UpdateStyleDto {
  @IsString()
  @IsOptional()
  @Length(2, 100)
  name?: string;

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
