import {
  IsOptional,
  IsString,
  Length,
  IsIn,
  IsObject,
} from 'class-validator';

export class UpdateVendorDto {
  @IsString()
  @IsOptional()
  @Length(2, 100)
  name?: string;

  @IsString()
  @IsOptional()
  @Length(2, 50)
  code?: string;

  @IsString()
  @IsOptional()
  @IsIn(['customer', 'supplier'])
  type?: string;

  @IsString()
  @IsOptional()
  @Length(1, 50)
  contactPerson?: string;

  @IsString()
  @IsOptional()
  @Length(1, 20)
  phone?: string;

  @IsString()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  @Length(1, 50)
  idCard?: string;

  @IsObject()
  @IsOptional()
  bodyData?: Record<string, any>;

  @IsString()
  @IsOptional()
  level?: string;

  @IsString()
  @IsOptional()
  remark?: string;

  @IsString()
  @IsOptional()
  status?: string;
}
