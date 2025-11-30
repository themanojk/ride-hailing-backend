import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { RideLogService } from '../ride-log/ride-log.service';
import { Ride } from '../rides/rides.service';

@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly rideLogService: RideLogService,
  ) {}

  private candidatesKey(rideId: string) {
    return `ride:candidates:${rideId}`;
  }

  private rejectedKey(rideId: string) {
    return `ride:rejected:${rideId}`;
  }

  async broadcastRideToNearbyDrivers(
    ride: Ride,
    radiusKm: number,
  ): Promise<{ candidateDriverIds: string[] }> {
    const redis = this.redisService.getClient();

    const pickupLat = Number(ride.pickup_lat);
    const pickupLng = Number(ride.pickup_lng);
    const vehicleType = String(ride.vehicle_type);
    const city = ride.city;

    if (!city) {
      this.logger.warn(
        `Ride ${ride.id} has no city; skipping broadcast`,
      );
      return { candidateDriverIds: [] };
    }

    // 1. Find nearby driverIds via GEO
    const rawDrivers = await this.redisService.findNearbyDrivers({
      city,
      vehicleType,
      lat: pickupLat,
      lng: pickupLng,
      radiusKm,
      limit: 10, // TODO: configurable later
    });

    if (!rawDrivers.length) {
      this.logger.log(
        `No drivers found for ride ${ride.id} within ${radiusKm}km`,
      );

      await this.rideLogService.log({
        rideId: ride.id,
        actorType: 'SYSTEM',
        actorId: null,
        action: 'RIDE_SEARCH_BROADCAST',
        fromStatus: ride.status,
        toStatus: ride.status,
        metadata: {
          radius_km: radiusKm,
          candidates: [],
          note: 'no_drivers_in_radius',
        },
      });

      return { candidateDriverIds: [] };
    }

    // 2. Filter out drivers who already rejected this ride
    const rejectedKey = this.rejectedKey(ride.id);
    const candidates: string[] = [];

    for (const driverId of rawDrivers) {
      const isRejected = await redis.sismember(rejectedKey, driverId);
      if (!isRejected) {
        candidates.push(driverId);
      }
    }

    if (!candidates.length) {
      await this.rideLogService.log({
        rideId: ride.id,
        actorType: 'SYSTEM',
        actorId: null,
        action: 'RIDE_SEARCH_BROADCAST',
        fromStatus: ride.status,
        toStatus: ride.status,
        metadata: {
          radius_km: radiusKm,
          candidates: [],
          note: 'all_candidates_rejected_previously',
        },
      });

      return { candidateDriverIds: [] };
    }

    // 3. Store candidate list in Redis set
    const candidatesKey = this.candidatesKey(ride.id);
    await redis.sadd(candidatesKey, ...candidates);
    await redis.expire(candidatesKey, 300); // TTL 5 minutes

    // 4. Log
    await this.rideLogService.log({
      rideId: ride.id,
      actorType: 'SYSTEM',
      actorId: null,
      action: 'RIDE_SEARCH_BROADCAST',
      fromStatus: ride.status,
      toStatus: ride.status,
      metadata: {
        radius_km: radiusKm,
        candidates,
      },
    });

    // 5. TODO: FCM/APNs – notify these drivers
    // Here we would:
    //  - Look up device tokens per driverId
    //  - Call FCM/APNs with a "NEW_RIDE" payload
    // For now we just log:
    this.logger.log(
      `Broadcasted ride ${ride.id} to drivers [${candidates.join(', ')}] within ${radiusKm}km`,
    );

    return { candidateDriverIds: candidates };
  }

  // helpers for accept/reject logic

  async isCandidate(rideId: string, driverId: string): Promise<boolean> {
    const redis = this.redisService.getClient();
    return !!(await redis.sismember(this.candidatesKey(rideId), driverId));
  }

  async markRejected(rideId: string, driverId: string): Promise<void> {
    const redis = this.redisService.getClient();
    await redis.sadd(this.rejectedKey(rideId), driverId);
    await redis.expire(this.rejectedKey(rideId), 600); // 10 min
  }
}
