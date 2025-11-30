import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { DriversModule } from 'src/drivers/drivers.module';
import { AdminDriversController } from './admin-drivers.controller';
import { AdminRidesController } from './admin-rides.controller';
import { RidesModule } from 'src/rides/rides.module';
import { SettingsModule } from 'src/settings/settings.module';

@Module({
  imports: [DriversModule, RidesModule, SettingsModule],
  providers: [AdminService],
  controllers: [AdminDriversController, AdminRidesController]
})
export class AdminModule {}
