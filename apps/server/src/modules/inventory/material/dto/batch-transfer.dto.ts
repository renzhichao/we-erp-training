import { IsUUID, IsString, IsOptional } from 'class-validator';

export class BatchTransferDto {
  @IsUUID(undefined, { each: true })
  ids!: string[];

  @IsUUID()
  warehouseId!: string;

  @IsString()
  @IsOptional()
  remark?: string;
}
