import { IsNotEmpty, IsNumber, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { VehicleType } from 'src/common/enums/vehicle-type.enum';

export class EstimateFareDto {
  @IsString()
  @IsNotEmpty()
  vehicle_type: VehicleType;

  @Type(() => Number)
  @IsNumber()
  distance_km: number;

  @Type(() => Number)
  @IsNumber()
  duration_min: number;
}
