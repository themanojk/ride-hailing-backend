import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PricingService } from './pricing.service';
import { CreatePricingDto } from './dto/create-pricing.dto';
import { UpdatePricingDto } from './dto/update-pricing.dto';
import { EstimateFareDto } from './dto/estimate-fare.dto';
import { VehicleType } from '../common/enums/vehicle-type.enum';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@Controller()
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  // --- ADMIN: CRUD pricing ---

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('admin/pricing')
  create(@Body() dto: CreatePricingDto) {
    return this.pricingService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/pricing')
  findAll() {
    return this.pricingService.findAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/pricing/:vehicleType')
  findOne(@Param('vehicleType') vehicleType: VehicleType) {
    return this.pricingService.findOne(vehicleType);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('admin/pricing/:vehicleType')
  update(
    @Param('vehicleType') vehicleType: VehicleType,
    @Body() dto: UpdatePricingDto,
  ) {
    return this.pricingService.update(vehicleType, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete('admin/pricing/:vehicleType')
  remove(@Param('vehicleType') vehicleType: VehicleType) {
    return this.pricingService.remove(vehicleType);
  }

  // --- PUBLIC / APP: estimate fare ---

  @Post('pricing/estimate')
  estimate(@Body() dto: EstimateFareDto) {
    return this.pricingService.estimateFare(dto);
  }
}
