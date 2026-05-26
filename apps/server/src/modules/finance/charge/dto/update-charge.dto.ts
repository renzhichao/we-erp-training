import { IsOptional, IsString, IsNumber, Min, IsUUID } from 'class-validator';

export class UpdateChargeDto {
  @IsUUID()
  @IsOptional()
  vendorId?: string;

  @IsString()
  @IsOptional()
  type?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  amount?: number;

  @IsString()
  @IsOptional()
  description?: string;
}
