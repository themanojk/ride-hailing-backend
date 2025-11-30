import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';
import { VehicleType } from '../common/enums/vehicle-type.enum';
import { RideStatus } from '../common/enums/ride-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { PricingService } from '../pricing/pricing.service';
import { SettingsService } from '../settings/settings.service';
import { MatchingService } from '../matching/matching.service';
import { RideLogService } from '../ride-log/ride-log.service';

import { CreateRideDto } from './dto/create-ride.dto';
import { DriverActionDto } from './dto/driver-action.dto';
import { RedisService } from 'src/redis/redis.service';
import { DriverStatus } from 'src/common/enums/driver-status.enum';
import { AdminListRidesDto } from 'src/admin/dto/admin-list-rides.dto';

export interface Ride {
  id: string;
  customer_id: string;
  driver_id: string | null;
  vehicle_type: VehicleType | string;
  pickup_lat: string | number;
  pickup_lng: string | number;
  pickup_address: string;
  drop_lat: string | number;
  drop_lng: string | number;
  drop_address: string;
  city: string | null;
  status: RideStatus | string;
  estimated_fare: string | number | null;
  final_fare: string | number | null;
  payment_status: PaymentStatus | string;
  requested_at?: Date | string;
  accepted_at?: Date | string | null;
  started_at?: Date | string | null;
  completed_at?: Date | string | null;
  cancelled_at?: Date | string | null;
  cancellation_reason?: string | null;
  last_search_radius_km?: number | null;
  retry_count?: number | null;
}

@Injectable()
export class RidesService {
  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
    private readonly pricingService: PricingService,
    private readonly settingsService: SettingsService,
    private readonly matchingService: MatchingService,
    private readonly rideLogService: RideLogService,
    private readonly redisService: RedisService,
  ) {}

  private toNumber(value: string | number | null | undefined): number | null {
    if (value === null || value === undefined) return null;
    return Number(value);
  }

  async createRide(customerId: string, dto: CreateRideDto): Promise<Ride> {
    // 1. Estimate fare
    const estimate = await this.pricingService.estimateFare({
      vehicle_type: dto.vehicle_type,
      distance_km: dto.distance_km,
      duration_min: dto.duration_min,
    });

    // 2. Load base radius from config
    const baseRadius = await this.settingsService.getNumber(
      'ride.search.radius.default',
      'global',
      3,
    );

    // 3. Insert ride
    const [ride] = await this.knex<Ride>('rides')
      .insert({
        customer_id: customerId,
        driver_id: null,
        vehicle_type: dto.vehicle_type,
        pickup_lat: dto.pickup_lat,
        pickup_lng: dto.pickup_lng,
        pickup_address: dto.pickup_address,
        drop_lat: dto.drop_lat,
        drop_lng: dto.drop_lng,
        drop_address: dto.drop_address,
        city: dto.city,
        status: RideStatus.REQUESTED,
        estimated_fare: estimate.estimated_fare,
        final_fare: null,
        payment_status: PaymentStatus.PENDING,
        requested_at: this.knex.fn.now(),
        last_search_radius_km: baseRadius,
        retry_count: 0,
      })
      .returning('*');
    
    // 4. Log ride requested
    await this.rideLogService.log({
      rideId: ride.id,
      actorType: 'CUSTOMER',
      actorId: customerId,
      action: 'RIDE_REQUESTED',
      fromStatus: null,
      toStatus: ride.status,
      metadata: {
        vehicle_type: ride.vehicle_type,
        pickup_lat: ride.pickup_lat,
        pickup_lng: ride.pickup_lng,
      },
    });

    // 5. Fire initial broadcast (soft assign, via Redis)
  await this.matchingService.broadcastRideToNearbyDrivers(
    ride,
    Number(baseRadius),
  );

    return ride;
  }

  async getRideForCustomer(id: string, customerId: string): Promise<Ride> {
    const ride = await this.knex<Ride>('rides').where({ id }).first();
    if (!ride) throw new NotFoundException('Ride not found');
    if (ride.customer_id !== customerId) {
      throw new ForbiddenException('Not your ride');
    }
    return ride;
  }

  async listCustomerRides(customerId: string): Promise<Ride[]> {
    return this.knex<Ride>('rides')
      .where({ customer_id: customerId })
      .orderBy('requested_at', 'desc')
      .limit(50);
  }

  async listDriverRides(driverId: string): Promise<Ride[]> {
    return this.knex<Ride>('rides')
      .where({ driver_id: driverId })
      .orderBy('requested_at', 'desc')
      .limit(50);
  }

  async driverAcceptRide(rideId: string, driverId: string): Promise<Ride> {
    // 1. Load ride
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) throw new NotFoundException('Ride not found');

    if (ride.status !== RideStatus.REQUESTED) {
      throw new BadRequestException('Ride is not in REQUESTED status');
    }

    // 2. Optional: check if driver was a candidate
    const isCandidate = await this.matchingService.isCandidate(
      rideId,
      driverId,
    );
    if (!isCandidate) {
      // not strictly required, but useful to avoid random accepts
      // You can decide to reject or just log a warning.
      // Here, we just log and continue.
      // throw new ForbiddenException('You were not invited for this ride');
    }

    // 3. Fetch driver profile (for city & vehicle_type)
    const driverProfile = await this.knex<any>('driver_profiles')
      .where({ user_id: driverId })
      .first();
    if (!driverProfile) {
      throw new NotFoundException('Driver profile not found');
    }

    if (driverProfile.verification_status !== 'APPROVED') {
      throw new ForbiddenException('Driver is not approved');
    }

    // 4. Concurrency-safe assign using DB
    const [updatedRide] = await this.knex<Ride>('rides')
      .where({ id: rideId, status: RideStatus.REQUESTED })
      .update(
        {
          driver_id: driverId,
          status: RideStatus.DRIVER_ASSIGNED,
          accepted_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    if (!updatedRide) {
      // Someone else already accepted
      throw new BadRequestException('Ride already accepted by another driver');
    }

    // 5. Mark driver as ON_TRIP and not available
    const [updatedProfile] = await this.knex<any>('driver_profiles')
      .where({ user_id: driverId })
      .update(
        {
          status: DriverStatus.ON_TRIP,
          is_available: false,
          last_location_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    // 6. Remove from GEO so they no longer get new rides
    if (updatedProfile.city) {
      await this.redisService.removeDriverFromGeo({
        driverId,
        city: updatedProfile.city,
        vehicleType: String(updatedProfile.vehicle_type),
      });
    }

    // 7. Log acceptance + status change
    await this.rideLogService.log({
      rideId: ride.id,
      actorType: 'DRIVER',
      actorId: driverId,
      action: 'DRIVER_ACCEPTED',
      fromStatus: ride.status,
      toStatus: updatedRide.status,
      metadata: {},
    });

    return updatedRide;
  }

  async driverStartRide(rideId: string, driverId: string): Promise<Ride> {
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) throw new NotFoundException('Ride not found');

    if (ride.driver_id !== driverId) {
      throw new ForbiddenException('You are not assigned to this ride');
    }
    if (ride.status !== RideStatus.DRIVER_ASSIGNED) {
      throw new BadRequestException('Ride is not in DRIVER_ASSIGNED status');
    }

    const [updated] = await this.knex<Ride>('rides')
      .where({ id: rideId })
      .update(
        {
          status: RideStatus.STARTED,
          started_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    return updated;
  }

  async driverCompleteRide(
    rideId: string,
    driverId: string,
    actualDistanceKm: number,
    actualDurationMin: number,
  ): Promise<Ride> {
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) throw new NotFoundException('Ride not found');

    if (ride.driver_id !== driverId) {
      throw new ForbiddenException('You are not assigned to this ride');
    }
    if (ride.status !== RideStatus.STARTED) {
      throw new BadRequestException('Ride is not in STARTED status');
    }

    // Recalculate fare based on actual distance/time
    const estimate = await this.pricingService.estimateFare({
      vehicle_type: ride.vehicle_type as VehicleType,
      distance_km: actualDistanceKm,
      duration_min: actualDurationMin,
    });

    const [updated] = await this.knex<Ride>('rides')
      .where({ id: rideId })
      .update(
        {
          status: RideStatus.COMPLETED,
          completed_at: this.knex.fn.now(),
          final_fare: estimate.estimated_fare,
          payment_status: PaymentStatus.PENDING, // will move to PAID after payment
        },
      )
      .returning('*');

    return updated;
  }

  async driverCancelRide(
    rideId: string,
    driverId: string,
    body: DriverActionDto,
  ): Promise<Ride> {
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) throw new NotFoundException('Ride not found');

    if (ride.driver_id && ride.driver_id !== driverId) {
      throw new ForbiddenException('You are not assigned to this ride');
    }

    if (
      ride.status === RideStatus.COMPLETED ||
      ride.status === RideStatus.CANCELLED
    ) {
      throw new BadRequestException('Ride already completed/cancelled');
    }

    const [updated] = await this.knex<Ride>('rides')
      .where({ id: rideId })
      .update(
        {
          status: RideStatus.CANCELLED,
          cancelled_at: this.knex.fn.now(),
          cancellation_reason: body.cancellation_reason ?? 'DRIVER_CANCELLED',
        },
      )
      .returning('*');

    return updated;
  }

  async driverRejectRide(rideId: string, driverId: string): Promise<void> {
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) throw new NotFoundException('Ride not found');

    if (ride.status !== RideStatus.REQUESTED) {
      throw new BadRequestException(
        'Ride cannot be rejected in current status',
      );
    }

    // Optional: verify candidate
    const isCandidate = await this.matchingService.isCandidate(
      rideId,
      driverId,
    );
    if (!isCandidate) {
      // You can either ignore or fail; here we ignore and still mark as rejected to avoid spam
      // throw new ForbiddenException('You were not invited for this ride');
    }

    // 1. Mark in Redis as rejected
    await this.matchingService.markRejected(rideId, driverId);

    // 2. Log
    await this.rideLogService.log({
      rideId: ride.id,
      actorType: 'DRIVER',
      actorId: driverId,
      action: 'DRIVER_REJECTED',
      fromStatus: ride.status,
      toStatus: ride.status,
      metadata: {},
    });

    // No state change to ride; it remains REQUESTED and can be retried
  }

  async retrySearch(rideId: string, customerId: string) {
    // 1. Load ride
    const ride = await this.knex<Ride>('rides').where({ id: rideId }).first();
    if (!ride) {
      throw new NotFoundException('Ride not found');
    }

    if (ride.customer_id !== customerId) {
      throw new ForbiddenException('Not your ride');
    }

    // Only allow retry if still searching
    if (ride.status !== RideStatus.REQUESTED) {
      throw new BadRequestException('Ride is not in a searchable state');
    }

    // 2. Load config
    // For now we use global scope; later we can build scope string based on city/vehicle_type
    const baseRadius = await this.settingsService.getNumber(
      'ride.search.radius.default',
      'global',
      3,
    );
    const maxRadius = await this.settingsService.getNumber(
      'ride.search.radius.max',
      'global',
      8,
    );
    const retryMultiplier = await this.settingsService.getNumber(
      'ride.search.radius.retry.multiplier',
      'global',
      1.5,
    );
    const maxRetries = await this.settingsService.getNumber(
      'ride.search.retry.max',
      'global',
      3,
    );

    const currentRetryCount = (ride as any).retry_count ?? 0;
    const currentRadius =
      (ride as any).last_search_radius_km != null
        ? Number((ride as any).last_search_radius_km)
        : baseRadius;

    // 3. Check retry limit
    if (currentRetryCount >= maxRetries) {
      // Move to TIMEOUT (later we also log via RideLogService)
      const [updated] = await this.knex<Ride>('rides')
        .where({ id: rideId })
        .update(
          {
            status: RideStatus.TIMEOUT,
          },
        )
        .returning('*');

      // TODO: rideLogService.logTimeout(...)
      return {
        ride: updated,
        message: 'Max retry attempts reached, ride timed out',
      };
    }

    // 4. Compute new radius
    let newRadius = currentRadius * retryMultiplier;
    if (newRadius > maxRadius) {
      newRadius = maxRadius;
    }

    // 5. Persist new radius + retry count
    const [updatedRide] = await this.knex<Ride>('rides')
      .where({ id: rideId })
      .update(
        {
          last_search_radius_km: newRadius,
          retry_count: currentRetryCount + 1,
        },
      )
      .returning('*');

    // 6. Broadcast again (soft assign)
    const result = await this.matchingService.broadcastRideToNearbyDrivers(
      updatedRide,
      newRadius,
    );

    await this.rideLogService.log({
      rideId: ride.id,
      actorType: 'CUSTOMER',
      actorId: customerId,
      action: 'RIDE_SEARCH_RETRY',
      fromStatus: ride.status,
      toStatus: ride.status,
      metadata: {
        previous_radius_km: currentRadius,
        new_radius_km: newRadius,
        previous_retry_count: currentRetryCount,
      },
    });

    return {
      ride: updatedRide,
      radius_km: newRadius,
      retry_count: currentRetryCount + 1,
      candidates_notified: result.candidateDriverIds.length,
    };
  }

  async adminListRides(query: AdminListRidesDto) {
    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 50;
    const offset = (page - 1) * limit;

    const qb = this.knex('rides as r')
      .leftJoin('users as c', 'c.id', 'r.customer_id')
      .leftJoin('users as d', 'd.id', 'r.driver_id')
      .select(
        'r.id',
        'r.customer_id',
        'c.full_name as customer_name',
        'c.phone as customer_phone',
        'r.driver_id',
        'd.full_name as driver_name',
        'd.phone as driver_phone',
        'r.vehicle_type',
        'r.city',
        'r.status',
        'r.estimated_fare',
        'r.final_fare',
        'r.payment_status',
        'r.requested_at',
        'r.accepted_at',
        'r.started_at',
        'r.completed_at',
        'r.cancelled_at',
      );

    if (query.customer_id) {
      qb.where('r.customer_id', query.customer_id);
    }

    if (query.driver_id) {
      qb.where('r.driver_id', query.driver_id);
    }

    if (query.status) {
      qb.where('r.status', query.status);
    }

    if (query.city) {
      qb.where('r.city', query.city);
    }

    if (query.from_date) {
      qb.where('r.requested_at', '>=', query.from_date);
    }

    if (query.to_date) {
      qb.where('r.requested_at', '<=', query.to_date);
    }

    const [{ count }] = await qb.clone().clearSelect().count('* as count');

    const rows = await qb
      .orderBy('r.requested_at', 'desc')
      .limit(limit)
      .offset(offset);

    return {
      data: rows,
      page,
      limit,
      total: Number(count),
    };
  }

  async adminExportRides(query: AdminListRidesDto): Promise<string> {
    // reuse same filters but no pagination; careful for huge exports in prod
    const qb = this.knex('rides as r')
      .leftJoin('users as c', 'c.id', 'r.customer_id')
      .leftJoin('users as d', 'd.id', 'r.driver_id')
      .select(
        'r.id',
        'r.customer_id',
        'c.full_name as customer_name',
        'c.phone as customer_phone',
        'r.driver_id',
        'd.full_name as driver_name',
        'd.phone as driver_phone',
        'r.vehicle_type',
        'r.city',
        'r.status',
        'r.estimated_fare',
        'r.final_fare',
        'r.payment_status',
        'r.requested_at',
        'r.accepted_at',
        'r.started_at',
        'r.completed_at',
        'r.cancelled_at',
      );

    if (query.customer_id) {
      qb.where('r.customer_id', query.customer_id);
    }

    if (query.driver_id) {
      qb.where('r.driver_id', query.driver_id);
    }

    if (query.status) {
      qb.where('r.status', query.status);
    }

    if (query.city) {
      qb.where('r.city', query.city);
    }

    if (query.from_date) {
      qb.where('r.requested_at', '>=', query.from_date);
    }

    if (query.to_date) {
      qb.where('r.requested_at', '<=', query.to_date);
    }

    const rows = await qb.orderBy('r.requested_at', 'desc');

    // Convert to CSV
    const records = rows.map((r) => ({
      ride_id: r.id,
      customer_id: r.customer_id,
      customer_name: r.customer_name,
      customer_phone: r.customer_phone,
      driver_id: r.driver_id,
      driver_name: r.driver_name,
      driver_phone: r.driver_phone,
      vehicle_type: r.vehicle_type,
      city: r.city,
      status: r.status,
      estimated_fare: r.estimated_fare,
      final_fare: r.final_fare,
      payment_status: r.payment_status,
      requested_at: r.requested_at,
      accepted_at: r.accepted_at,
      started_at: r.started_at,
      completed_at: r.completed_at,
      cancelled_at: r.cancelled_at,
    }));

    // if you don't want an extra dependency, you can build CSV manually
    const { stringify } = require('csv-stringify/sync');
    const csv = stringify(records, {
      header: true,
    });

    return csv;
  }
}
