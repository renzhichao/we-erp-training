import { IsNotEmpty, IsString } from 'class-validator';

export class VoidPolicyDto {
  @IsString()
  @IsNotEmpty()
  reason!: string;
}
