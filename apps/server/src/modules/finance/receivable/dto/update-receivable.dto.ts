import { IsOptional, IsNumber, Min, IsDate } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateReceivableDto {
  @IsNumber()
  @Min(0)
  @IsOptional()
  totalAmount?: number;

  @Type(() => Date)
  @IsDate()
  @IsOptional()
  dueDate?: Date;
}
