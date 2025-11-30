import { IsOptional, IsString } from 'class-validator';

export class DriverActionDto {
  @IsOptional()
  @IsString()
  cancellation_reason?: string;
}
