import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService, User } from '../users/users.service';
import { RegisterCustomerDto } from './dto/register-customer.dto';
import { RegisterDriverDto } from './dto/register-driver.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './jwt-payload.interface';
import { UserRole } from 'src/common/enums/user-role.enum';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  private buildToken(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role as UserRole,
    };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async registerCustomer(dto: RegisterCustomerDto) {
    const existing = await this.usersService.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('Phone already registered');
    }

    const user = await this.usersService.createCustomer(dto);
    const token = this.buildToken(user);
    return {
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
      },
      ...token,
    };
  }

  async registerDriver(dto: RegisterDriverDto) {
    const existing = await this.usersService.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('Phone already registered');
    }

    const user = await this.usersService.createDriver(dto);
    const token = this.buildToken(user);
    return {
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
      },
      ...token,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByPhone(dto.phone);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.usersService.validatePassword(
      user,
      dto.password,
    );

    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const token = this.buildToken(user);
    return {
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
      },
      ...token,
    };
  }
}
