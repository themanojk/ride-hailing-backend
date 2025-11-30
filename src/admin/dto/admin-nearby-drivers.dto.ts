// src/admin/dto/admin-nearby-drivers.dto.ts
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { VehicleType } from '../../common/enums/vehicle-type.enum';
import { DriverStatus } from '../../common/enums/driver-status.enum';

export class AdminNearbyDriversDto {
  @Type(() => Number)
  @IsNumber()
  lat: number;

  @Type(() => Number)
  @IsNumber()
  lng: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  radius_km?: number; // default in service, e.g. 3

  @IsOptional()
  @IsEnum(VehicleType)
  vehicle_type?: VehicleType;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsNumberString()
  limit?: string; // parse as number in service
}
