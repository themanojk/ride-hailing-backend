import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Logger
} from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';
import { RedisService } from '../redis/redis.service';
import { DriverStatus } from '../common/enums/driver-status.enum';
import { RideLogService } from '../ride-log/ride-log.service';
import { VehicleType } from '../common/enums/vehicle-type.enum';
import { AdminCreateDriverDto } from '../admin/dto/admin-create-driver.dto';
import { AdminListDriversDto } from '../admin/dto/admin-list-drivers.dto';
import { AdminNearbyDriversDto } from 'src/admin/dto/admin-nearby-drivers.dto';

export interface DriverProfile {
  id: string;
  user_id: string;
  vehicle_type: VehicleType | string;
  vehicle_number: string;
  verification_status: string; // PENDING | APPROVED | REJECTED
  status: DriverStatus | string;
  is_available: boolean;
  current_lat: string | number | null;
  current_lng: string | number | null;
  city: string | null;
  last_location_at?: Date | string | null;
  created_at?: Date | string | null;
}

@Injectable()
export class DriversService {
  private readonly logger = new Logger(DriversService.name);
  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
    private readonly redisService: RedisService,
    private readonly rideLogService: RideLogService,
  ) {}

  private async getDriverProfileByUserId(userId: string): Promise<DriverProfile> {
    const profile = await this.knex<DriverProfile>('driver_profiles')
      .where({ user_id: userId })
      .first();

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    return profile;
  }

  private ensureApproved(profile: DriverProfile) {
    if (profile.verification_status !== 'APPROVED') {
      throw new ForbiddenException('Driver is not approved');
    }
  }

  // Note: we assume city is non-null when we want to put driver into GEO
  private async addToGeo(profile: DriverProfile, lat: number, lng: number) {
    const redis = this.redisService;
    if (!profile.city) return;
    await redis.addDriverToGeo({
      driverId: profile.user_id,
      city: profile.city,
      vehicleType: String(profile.vehicle_type),
      lat,
      lng,
    });
  }

  private async removeFromGeo(profile: DriverProfile) {
    const redis = this.redisService;
    if (!profile.city) return;
    await redis.removeDriverFromGeo({
      driverId: profile.user_id,
      city: profile.city,
      vehicleType: String(profile.vehicle_type),
    });
  }

  async setAvailability(
    userId: string,
    payload: { is_available: boolean; lat?: number; lng?: number; city?: string },
  ) {
    const profile = await this.getDriverProfileByUserId(userId);
    this.ensureApproved(profile);

    const goingOnline = payload.is_available;
    const goingOffline = !payload.is_available;

    if (goingOnline) {
      if (
        payload.lat == null ||
        payload.lng == null ||
        !payload.city
      ) {
        throw new BadRequestException(
          'lat, lng and city are required when going online',
        );
      }

      // TODO: optional: check driver is not ON_TRIP in rides table

      // Update DB
      const [updated] = await this.knex<DriverProfile>('driver_profiles')
        .where({ id: profile.id })
        .update(
          {
            status: DriverStatus.AVAILABLE,
            is_available: true,
            current_lat: payload.lat,
            current_lng: payload.lng,
            city: payload.city,
            last_location_at: this.knex.fn.now(),
          },
        )
        .returning('*');

      // Update Redis GEO
      await this.addToGeo(
        {
          ...updated,
          vehicle_type: updated.vehicle_type,
        } as DriverProfile,
        payload.lat,
        payload.lng,
      );

      // Log
      await this.rideLogService.log({
        rideId: 'SYSTEM', // no ride – we can later support per-driver logs or omit
        actorType: 'DRIVER',
        actorId: userId,
        action: 'DRIVER_GO_ONLINE',
        fromStatus: profile.status,
        toStatus: updated.status,
        metadata: {
          city: updated.city,
          lat: payload.lat,
          lng: payload.lng,
        },
      }).catch(() => { /* non-critical */ });

      return updated;
    }

    // Going OFFLINE
    const [updated] = await this.knex<DriverProfile>('driver_profiles')
      .where({ id: profile.id })
      .update(
        {
          status: DriverStatus.OFFLINE,
          is_available: false,
          last_location_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    await this.removeFromGeo(updated as DriverProfile);

    await this.rideLogService.log({
      rideId: 'SYSTEM',
      actorType: 'DRIVER',
      actorId: userId,
      action: 'DRIVER_GO_OFFLINE',
      fromStatus: profile.status,
      toStatus: updated.status,
      metadata: {},
    }).catch(() => {});

    return updated;
  }

  async updateLocation(
    userId: string,
    payload: { lat: number; lng: number; city?: string },
  ) {
    this.logger.log(`Updating location for ${userId}`)
    const profile = await this.getDriverProfileByUserId(userId);
    this.ensureApproved(profile);

    const newCity = payload.city ?? profile.city;

    const [updated] = await this.knex<DriverProfile>('driver_profiles')
      .where({ id: profile.id })
      .update(
        {
          current_lat: payload.lat,
          current_lng: payload.lng,
          city: newCity,
          last_location_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    // If driver is AVAILABLE, keep them in GEO with updated location
    if (updated.status === DriverStatus.AVAILABLE && newCity) {
      await this.redisService.updateDriverLocation({
        driverId: updated.user_id,
        city: newCity,
        vehicleType: String(updated.vehicle_type),
        lat: payload.lat,
        lng: payload.lng,
      });
    }

    // Logging location changes at high frequency can be noisy;
    // we can log only major changes or skip. For now, keep it minimal.
    return updated;
  }

  // ADMIN: create driver (user + driver_profile)
  async adminCreateDriver(
    adminId: string,
    dto: AdminCreateDriverDto,
  ): Promise<{ user: any; driver_profile: DriverProfile }> {
    return await this.knex.transaction(async (trx) => {
      // 1. Create user with DRIVER role
      const [user] = await trx('users')
        .insert({
          full_name: dto.full_name,
          phone: dto.phone,
          role: 'DRIVER',
          is_active: true,
          created_at: trx.fn.now(),
        })
        .returning('*');

      // 2. Create driver profile
      const [profile] = await trx<DriverProfile>('driver_profiles')
        .insert({
          user_id: user.id,
          vehicle_type: dto.vehicle_type,
          vehicle_number: dto.vehicle_number,
          verification_status: 'PENDING',
          status: 'OFFLINE',
          is_available: false,
          current_lat: null,
          current_lng: null,
          city: dto.city ?? null,
          last_location_at: null,
          created_at: trx.fn.now(),
        })
        .returning('*');

      // (Optional) log to some admin audit table

      return { user, driver_profile: profile };
    });
  }

  // ADMIN: list drivers with filters & pagination
  async adminListDrivers(query: AdminListDriversDto) {
    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 20;
    const offset = (page - 1) * limit;

    const qb = this.knex('driver_profiles as dp')
      .join('users as u', 'u.id', 'dp.user_id')
      .select(
        'dp.id as driver_profile_id',
        'u.id as user_id',
        'u.full_name',
        'u.phone',
        'u.is_active',
        'dp.vehicle_type',
        'dp.verification_status',
        'dp.status',
        'dp.city',
        'dp.current_lat',
        'dp.current_lng',
        'dp.last_location_at',
      );

    if (query.verification_status) {
      qb.where('dp.verification_status', query.verification_status);
    }

    if (query.status) {
      qb.where('dp.status', query.status);
    }

    if (query.search) {
      qb.andWhere((builder) => {
        builder
          .whereILike('u.full_name', `%${query.search}%`)
          .orWhere('u.phone', 'ilike', `%${query.search}%`);
      });
    }

    const [{ count }] = await qb.clone().clearSelect().count('* as count');

    const rows = await qb
      .limit(limit)
      .offset(offset)
      .orderBy('u.created_at', 'desc');

    return {
      data: rows,
      page,
      limit,
      total: Number(count),
    };
  }

  // ADMIN: approve / reject driver
  async adminUpdateVerificationStatus(
    adminId: string,
    driverProfileId: string,
    status: 'APPROVED' | 'REJECTED',
  ) {
    const profile = await this.knex<DriverProfile>('driver_profiles')
      .where({ id: driverProfileId })
      .first();

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    const [updated] = await this.knex<DriverProfile>('driver_profiles')
      .where({ id: driverProfileId })
      .update({
        verification_status: status,
      })
      .returning('*');

    // If rejected, also force driver offline & not available
    if (status === 'REJECTED') {
      await this.knex('driver_profiles')
        .where({ id: driverProfileId })
        .update({
          status: DriverStatus.OFFLINE,
          is_available: false,
        });
    }

    // Optional: log admin action in some audit table

    return updated;
  }

  /**
   * ADMIN: find available drivers near coordinates
   */
  async searchNearbyDrivers(params: {
    lat: number;
    lng: number;
    radiusKm: number;
    vehicleType?: VehicleType;
    city?: string;
    limit?: number;
  }) {
    const { lat, lng, radiusKm, vehicleType, city, limit = 20 } = params;

    this.logger.log(
      `[SEARCH] redis GEOSEARCH lat=${lat}, lng=${lng}, radiusKm=${radiusKm}, limit=${limit}`,
    );

    const results = await this.redisService.findNearbyDrivers({
      city,
      vehicleType,
      lat,
      lng,
      radiusKm,
      limit: 10, // TODO: configurable later
    });

    this.logger.debug(
      `[SEARCH] raw redis results (first 5): ${JSON.stringify(
        results.slice ? results.slice(0, 5) : results,
      )}`,
    );

    // Map your Redis results -> driver IDs + distance
    const drivers = results.map((r: any) => ({
      driverId: r.member ?? r,
      distance_km: Number(r.distance ?? r[1]) || null,
    }));

    this.logger.log(
      `[SEARCH] found ${drivers.length} drivers within ${radiusKm}km`,
    );

    // You may already be enriching with DB/Redis hashes here. Keep that logic.
    return {
      center: { lat, lng },
      radius_km: radiusKm,
      drivers,
    };
  }
}
