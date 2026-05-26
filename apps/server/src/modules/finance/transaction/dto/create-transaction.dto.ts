import { IsNotEmpty, IsNumber, IsString, IsOptional, Min, IsUUID } from 'class-validator';

export class CreateTransactionDto {
  @IsString()
  @IsNotEmpty()
  type!: string;

  @IsNumber()
  @Min(0)
  @IsNotEmpty()
  amount!: number;

  @IsString()
  @IsNotEmpty()
  direction!: string;

  @IsUUID()
  @IsOptional()
  vendorId?: string;

  @IsString()
  @IsOptional()
  relatedType?: string;

  @IsUUID()
  @IsOptional()
  relatedId?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
