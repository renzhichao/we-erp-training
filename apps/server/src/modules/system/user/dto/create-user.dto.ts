import { IsNotEmpty, IsString, IsOptional, Length, IsArray, IsUUID, IsEmail } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  username!: string;

  @IsString()
  @IsOptional()
  @Length(6, 100)
  password?: string;

  @IsString()
  @IsOptional()
  @Length(2, 50)
  realName?: string;

  @IsString()
  @IsOptional()
  @Length(11, 20)
  phone?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsArray()
  @IsUUID('4', { each: true })
  @IsOptional()
  roleIds?: string[];

  @IsUUID('4')
  @IsOptional()
  orgId?: string;
}
