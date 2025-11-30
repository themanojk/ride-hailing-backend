import {
  Controller,
  Get,
  Header,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RidesService } from '../rides/rides.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { AdminListRidesDto } from './dto/admin-list-rides.dto';

@Controller('admin/rides')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminRidesController {
  constructor(private readonly ridesService: RidesService) {}

  @Get()
  list(@Query() query: AdminListRidesDto) {
    return this.ridesService.adminListRides(query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="rides.csv"')
  async export(@Query() query: AdminListRidesDto): Promise<string> {
    return this.ridesService.adminExportRides(query);
  }
}
