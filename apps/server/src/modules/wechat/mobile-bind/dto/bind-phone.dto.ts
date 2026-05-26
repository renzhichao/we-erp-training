import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Length,
} from 'class-validator';

export class BindPhoneDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^1\d{10}$/, { message: '手机号格式不正确' })
  phone!: string;

  @IsString()
  @IsNotEmpty()
  @Length(6, 6, { message: '验证码为6位数字' })
  code!: string;

  @IsString()
  @IsOptional()
  openid?: string;
}
