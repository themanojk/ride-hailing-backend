import { IsEnum, IsNotEmpty, IsOptional, IsPhoneNumber, IsString } from 'class-validator';
import { VehicleType } from '../../common/enums/vehicle-type.enum';

export class AdminCreateDriverDto {
  @IsString()
  @IsNotEmpty()
  full_name: string;

  @IsPhoneNumber('IN') // change region as needed
  phone: string;

  @IsEnum(VehicleType)
  vehicle_type: VehicleType;

  @IsString()
  vehicle_number: string;

  @IsOptional()
  @IsString()
  city?: string;
}
