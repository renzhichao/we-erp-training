import { IsNumber, IsString, IsOptional, Min } from 'class-validator';

export class AddPaymentDto {
  @IsNumber()
  @Min(0)
  amount!: number;

  @IsString()
  paymentMethod!: string;

  @IsString()
  @IsOptional()
  paymentDate?: string;

  @IsString()
  @IsOptional()
  remark?: string;
}
