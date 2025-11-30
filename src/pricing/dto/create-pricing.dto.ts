import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { VehicleType } from 'src/common/enums/vehicle-type.enum';

export class CreatePricingDto {
  @IsString()
  @IsNotEmpty()
  vehicle_type: VehicleType; // e.g. BIKE, SEDAN, SUV

  @Type(() => Number)
  @IsNumber()
  base_fare: number;

  @Type(() => Number)
  @IsNumber()
  per_km: number;

  @Type(() => Number)
  @IsNumber()
  per_minute: number;

  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  min_fare?: number;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
