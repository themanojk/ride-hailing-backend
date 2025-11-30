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
} from '@nestjs/common';
import { RidesService } from './rides.service';
import { CreateRideDto } from './dto/create-ride.dto';
import { DriverActionDto } from './dto/driver-action.dto';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller('rides')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RidesController {
  constructor(private readonly ridesService: RidesService) {}

  // CUSTOMER: create ride
  @Roles(UserRole.CUSTOMER)
  @Post()
  create(@Req() req: any, @Body() dto: CreateRideDto) {
    const customerId = req.user.id;
    return this.ridesService.createRide(customerId, dto);
  }

  // CUSTOMER: get own ride
  @Roles(UserRole.CUSTOMER)
  @Get(':id')
  getOne(@Req() req: any, @Param('id') id: string) {
    return this.ridesService.getRideForCustomer(id, req.user.id);
  }

  // CUSTOMER: list rides
  @Roles(UserRole.CUSTOMER)
  @Get()
  listCustomerRides(@Req() req: any) {
    return this.ridesService.listCustomerRides(req.user.id);
  }

  // DRIVER: list own rides
  @Roles(UserRole.DRIVER)
  @Get('driver/my')
  listDriverRides(@Req() req: any) {
    return this.ridesService.listDriverRides(req.user.id);
  }

  // DRIVER: accept ride
  @Roles(UserRole.DRIVER)
  @Patch(':id/accept')
  accept(@Req() req: any, @Param('id') id: string) {
    return this.ridesService.driverAcceptRide(id, req.user.id);
  }

  // DRIVER: start ride
  @Roles(UserRole.DRIVER)
  @Patch(':id/start')
  start(@Req() req: any, @Param('id') id: string) {
    return this.ridesService.driverStartRide(id, req.user.id);
  }

  // DRIVER: complete ride
  @Roles(UserRole.DRIVER)
  @Patch(':id/complete')
  complete(
    @Req() req: any,
    @Param('id') id: string,
    @Query('distance_km') distance_km: string,
    @Query('duration_min') duration_min: string,
  ) {
    const dist = Number(distance_km);
    const dur = Number(duration_min);
    return this.ridesService.driverCompleteRide(id, req.user.id, dist, dur);
  }

  // DRIVER: cancel ride
  @Roles(UserRole.DRIVER)
  @Patch(':id/cancel')
  cancel(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: DriverActionDto,
  ) {
    return this.ridesService.driverCancelRide(id, req.user.id, body);
  }

  @Roles(UserRole.CUSTOMER)
  @Post(':id/retry-search')
  retrySearch(@Req() req: any, @Param('id') id: string) {
    const customerId = req.user.id;
    return this.ridesService.retrySearch(id, customerId);
  }

  @Roles(UserRole.DRIVER)
  @Patch(':id/reject')
  reject(@Req() req: any, @Param('id') id: string) {
    return this.ridesService.driverRejectRide(id, req.user.id);
  }

  // (optional) ADMIN: in future, we can add /rides/admin/list etc.
}
