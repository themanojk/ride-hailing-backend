import { IsEnum, IsNumberString, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class AdminListDriversDto {
  @IsOptional()
  @IsString()
  search?: string; // name/phone

  @IsOptional()
  @IsString()
  verification_status?: 'PENDING' | 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  status?: 'OFFLINE' | 'AVAILABLE' | 'ON_TRIP';

  @IsOptional()
  @IsNumberString()
  page?: string;

  @IsOptional()
  @IsNumberString()
  limit?: string;
}
