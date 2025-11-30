import { IsOptional, IsString } from 'class-validator';

export class UpsertConfigDto {
  @IsString()
  key: string;

  @IsOptional()
  @IsString()
  scope?: string;

  @IsString()
  value: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  label?: string;
}
