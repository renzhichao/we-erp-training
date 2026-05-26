import { IsUUID, IsString, IsOptional, IsIn } from 'class-validator';

export class BatchStatusChangeDto {
  @IsUUID(undefined, { each: true })
  ids!: string[];

  @IsString()
  @IsIn(['in_stock', 'lent', 'sold', 'disposed', 'modifying'])
  status!: string;

  @IsString()
  @IsOptional()
  remark?: string;
}
