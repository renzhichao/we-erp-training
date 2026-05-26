import { IsUUID, IsNumber, IsString, IsOptional } from 'class-validator';

export class BatchPriceAdjustDto {
  @IsUUID(undefined, { each: true })
  ids!: string[];

  @IsNumber()
  costPrice!: number;

  @IsString()
  @IsOptional()
  remark?: string;
}
