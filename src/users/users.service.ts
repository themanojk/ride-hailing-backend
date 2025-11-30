import { Inject, Injectable } from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';
import * as bcrypt from 'bcrypt';
import { VehicleType } from 'src/common/enums/vehicle-type.enum';
import { UserRole } from 'src/common/enums/user-role.enum';

export interface User {
  id: string;
  full_name: string;
  phone: string;
  email?: string;
  role: UserRole;
  password_hash?: string;
  is_active: boolean;
}

@Injectable()
export class UsersService {
  private readonly SALT_ROUNDS = 10;

  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
  ) {}

  async findByPhone(phone: string): Promise<User | undefined> {
    return this.knex<User>('users').where({ phone }).first();
  }

  async findById(id: string): Promise<User | undefined> {
    return this.knex<User>('users').where({ id }).first();
  }

  async createCustomer(payload: {
    full_name: string;
    phone: string;
    email?: string;
    password: string;
  }): Promise<User> {
    const hash = await bcrypt.hash(payload.password, this.SALT_ROUNDS);

    const [user] = await this.knex<User>('users')
      .insert({
        full_name: payload.full_name,
        phone: payload.phone,
        email: payload.email ?? null,
        role: UserRole.CUSTOMER,
        password_hash: hash,
      })
      .returning('*');

    await this.knex('customer_profiles').insert({
      user_id: user.id,
      preferred_language: 'en',
    });

    return user;
  }

  async createDriver(payload: {
    full_name: string;
    phone: string;
    email?: string;
    password: string;
    vehicle_type: VehicleType;
    vehicle_number: string;
    license_number: string;
  }): Promise<User> {
    const hash = await bcrypt.hash(payload.password, this.SALT_ROUNDS);

    const [user] = await this.knex<User>('users')
      .insert({
        full_name: payload.full_name,
        phone: payload.phone,
        email: payload.email ?? null,
        role: UserRole.DRIVER,
        password_hash: hash,
      })
      .returning('*');

    await this.knex('driver_profiles').insert({
      user_id: user.id,
      vehicle_type: payload.vehicle_type,
      vehicle_number: payload.vehicle_number,
      license_number: payload.license_number,
      verification_status: 'PENDING',
    });

    return user;
  }

  async validatePassword(user: User, plainPassword: string): Promise<boolean> {
    if (!user.password_hash) return false;
    return bcrypt.compare(plainPassword, user.password_hash);
  }
}
