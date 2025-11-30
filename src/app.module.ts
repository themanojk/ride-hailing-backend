import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { DatabaseModule } from './database/database.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { PricingModule } from './pricing/pricing.module';
import { RidesModule } from './rides/rides.module';
import { SettingsModule } from './settings/settings.module';
import { MatchingModule } from './matching/matching.module';
import { RideLogModule } from './ride-log/ride-log.module';
import { RedisModule } from './redis/redis.module';
import { DriversModule } from './drivers/drivers.module';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    RedisModule,
    UsersModule,
    AuthModule,
    PricingModule,
    RidesModule,
    SettingsModule,
    MatchingModule,
    RideLogModule,
    DriversModule,
    AdminModule,
  ],
})
export class AppModule {}
