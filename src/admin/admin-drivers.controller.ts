import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  Logger
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AdminCreateDriverDto } from './dto/admin-create-driver.dto';
import { AdminListDriversDto } from './dto/admin-list-drivers.dto';
import { AdminUpdateDriverVerificationDto } from './dto/admin-update-driver-status.dto';
import { DriversService } from 'src/drivers/drivers.service';
import { SettingsService } from 'src/settings/settings.service';
import { AdminNearbyDriversDto } from './dto/admin-nearby-drivers.dto';

@Controller('admin/drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminDriversController {
  private readonly logger = new Logger(AdminDriversController.name);
  constructor(private readonly driversService: DriversService, private readonly settingsService: SettingsService) {}

  @Post()
  create(@Req() req: any, @Body() dto: AdminCreateDriverDto) {
    const adminId = req.user.id;
    return this.driversService.adminCreateDriver(adminId, dto);
  }

  @Get()
  list(@Query() query: AdminListDriversDto) {
    return this.driversService.adminListDrivers(query);
  }

  @Patch(':id/verification')
  updateVerification(
    @Req() req: any,
    @Param('id') driverProfileId: string,
    @Body() dto: AdminUpdateDriverVerificationDto,
  ) {
    const adminId = req.user.id;
    return this.driversService.adminUpdateVerificationStatus(
      adminId,
      driverProfileId,
      dto.status,
    );
  }

  @Get('nearby')
  async nearby(@Query() query: AdminNearbyDriversDto, @Req() req: any) {
    const adminId = req.user?.id;

    this.logger.log(
      `[NEARBY] admin=${adminId} lat=${query.lat}, lng=${query.lng}, radius_km=${query.radius_km}, vehicle_type=${query.vehicle_type}, city=${query.city}, limit=${query.limit}`,
    );

    // get default radius from config if not provided
    const radiusKm =
      query.radius_km ??
      (await this.settingsService.getNumber(
        'ride.search.radius.default',
        'scope',
        3, // fallback
      ));

    const limit = Number(query.limit) ?? 20;

    const result = await this.driversService.searchNearbyDrivers({
      lat: query.lat,
      lng: query.lng,
      radiusKm,
      vehicleType: query.vehicle_type,
      city: query.city,
      limit,
    });

    this.logger.log(
      `[NEARBY] admin=${adminId} -> found ${result.drivers.length} drivers within ${radiusKm}km`,
    );

    return {
      ...result,
      radius_km: radiusKm,
      limit,
    };
  }
}
