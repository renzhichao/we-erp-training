import { IsNotEmpty, IsNumber, IsUUID, Min, IsDate } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePayableDto {
  @IsUUID()
  @IsNotEmpty()
  inboundOrderId!: string;

  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsNumber()
  @Min(0)
  totalAmount!: number;

  @Type(() => Date)
  @IsDate()
  @IsNotEmpty()
  dueDate!: Date;
}
