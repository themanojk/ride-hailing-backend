import { Module } from '@nestjs/common';
import { MatchingService } from './matching.service';
import { RedisModule } from 'src/redis/redis.module';
import { RideLogModule } from 'src/ride-log/ride-log.module';

@Module({
  imports: [RedisModule, RideLogModule],
  providers: [MatchingService],
  exports: [MatchingService]
})
export class MatchingModule {}
