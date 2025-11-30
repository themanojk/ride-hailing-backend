import { Module } from '@nestjs/common';
import { RideLogService } from './ride-log.service';
import { DatabaseModule } from 'src/database/database.module';

@Module({
  imports: [DatabaseModule],
  providers: [RideLogService],
  exports: [RideLogService]
})
export class RideLogModule {}
