import { IsString, IsOptional, IsPhoneNumber, MinLength } from 'class-validator';

export class RegisterCustomerDto {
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
}
