import { IsString, IsOptional, IsPhoneNumber, MinLength } from 'class-validator';
import { VehicleType } from 'src/common/enums/vehicle-type.enum';

export class RegisterDriverDto {
  @IsString()
  full_name: string;

  @IsPhoneNumber('IN')
  phone: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  vehicle_type: VehicleType;

  @IsString()
  vehicle_number: string;

  @IsString()
  license_number: string;
}
