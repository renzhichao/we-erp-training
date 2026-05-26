import { IsArray, IsString, IsOptional, IsUUID, IsNotEmpty } from 'class-validator';

export class CreateExchangeDto {
  @IsUUID()
  @IsNotEmpty()
  vendorId!: string;

  @IsArray()
  @IsUUID('4', { each: true })
  materialIds!: string[];

  @IsString()
  @IsOptional()
  remark?: string;
}
