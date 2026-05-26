import { IsOptional, IsString } from 'class-validator';

export class UpdateStockCheckDto {
  @IsString()
  @IsOptional()
  notes?: string;
}
