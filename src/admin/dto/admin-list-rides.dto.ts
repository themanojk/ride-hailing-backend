import { IsDateString, IsEnum, IsNumberString, IsOptional, IsString } from 'class-validator';
import { RideStatus } from '../../common/enums/ride-status.enum';

export class AdminListRidesDto {
  @IsOptional()
  @IsString()
  customer_id?: string;

  @IsOptional()
  @IsString()
  driver_id?: string;

  @IsOptional()
  @IsEnum(RideStatus, { each: false })
  status?: RideStatus;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsDateString()
  from_date?: string; // ISO

  @IsOptional()
  @IsDateString()
  to_date?: string;   // ISO

  @IsOptional()
  @IsNumberString()
  page?: string;

  @IsOptional()
  @IsNumberString()
  limit?: string;
}
