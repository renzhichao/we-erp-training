import { IsString, IsInt, Min } from 'class-validator';

export class ScanItemDto {
  @IsString()
  barcode!: string;

  @IsInt()
  @Min(0)
  actualQuantity!: number;
}
