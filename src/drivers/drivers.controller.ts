import {
  Body,
  Controller,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { DriversService } from './drivers.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { UpdateLocationDto } from './dto/update-location.dto';

@Controller('drivers/me')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Patch('availability')
  async updateAvailability(
    @Req() req: any,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    const userId = req.user.id;
    return this.driversService.setAvailability(userId, {
      is_available: dto.is_available,
      lat: dto.lat,
      lng: dto.lng,
      city: dto.city,
    });
  }

  @Patch('location')
  async updateLocation(@Req() req: any, @Body() dto: UpdateLocationDto) {
    const userId = req.user.id;
    return this.driversService.updateLocation(userId, {
      lat: dto.lat,
      lng: dto.lng,
      city: dto.city,
    });
  }
}
