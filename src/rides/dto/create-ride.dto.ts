import { IsEnum, IsNotEmpty, IsNumber, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { VehicleType } from '../../common/enums/vehicle-type.enum';

export class CreateRideDto {
  @IsEnum(VehicleType)
  vehicle_type: VehicleType;

  @Type(() => Number)
  @IsNumber()
  pickup_lat: number;

  @Type(() => Number)
  @IsNumber()
  pickup_lng: number;

  @IsString()
  @IsNotEmpty()
  pickup_address: string;

  @Type(() => Number)
  @IsNumber()
  drop_lat: number;

  @Type(() => Number)
  @IsNumber()
  drop_lng: number;

  @IsString()
  @IsNotEmpty()
  drop_address: string;

  // For now, app can send these from client
  @Type(() => Number)
  @IsNumber()
  distance_km: number;

  @Type(() => Number)
  @IsNumber()
  duration_min: number;

  @IsString()
  @IsNotEmpty()
  city: string; 
}
