import { Module } from '@nestjs/common';
import { RidesService } from './rides.service';
import { RidesController } from './rides.controller';
import { DatabaseModule } from 'src/database/database.module';
import { PricingModule } from 'src/pricing/pricing.module';
import { AuthModule } from 'src/auth/auth.module';
import { SettingsModule } from 'src/settings/settings.module';
import { MatchingModule } from 'src/matching/matching.module';
import { RideLogModule } from 'src/ride-log/ride-log.module';
import { RedisModule } from 'src/redis/redis.module';

@Module({
  imports: [DatabaseModule, PricingModule, AuthModule, SettingsModule, MatchingModule, RideLogModule, RedisModule],
  providers: [RidesService],
  controllers: [RidesController],
  exports: [RidesService],
})
export class RidesModule {}
