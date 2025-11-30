import { Body, Controller, Get, Post, UseGuards, Req, Param, Patch } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../auth/jwt.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';
import { UpsertConfigDto } from './dto/upsert-confg.dto';
import { UpdateConfigDto } from './dto/update-config.dto';


@Controller('admin/config')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  list() {
    return this.settingsService.listAll();
  }

  @Patch(':key')
  async update(
    @Req() req: any,
    @Param('key') key: string,
    @Body() dto: UpdateConfigDto,
  ) {
    const adminId = req.user.id;

    // reuse the same service method, but we inject key here
    return this.settingsService.upsertConfig({
      key,
      ...dto,
      updatedBy: adminId,
    });
  }

  @Get(':key')
  getOne(@Param('key') key: string) {
    return this.settingsService.getConfigRow(key, 'global');
  }
}
