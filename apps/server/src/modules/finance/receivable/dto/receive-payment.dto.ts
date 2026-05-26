import { IsNotEmpty, IsNumber, IsString, IsOptional, Min } from 'class-validator';

export class ReceivePaymentDto {
  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  amount!: number;

  @IsString()
  @IsOptional()
  description?: string;
}
