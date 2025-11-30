import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis;
  private readonly logger = new Logger(RedisService.name);

  constructor() {
    const url = process.env.REDIS_URL;
    if (url) {
      this.client = new Redis(url);
    } else {
      this.client = new Redis({
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: Number(process.env.REDIS_PORT || 6379),
      });
    }
  }

  getClient(): Redis {
    return this.client;
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  // --- Helpers for driver GEO ---

  private geoKey(city: string, vehicleType: string): string {
    return `geo:drivers:${city}:${vehicleType}`;
  }

  async addDriverToGeo(params: {
    driverId: string;
    city: string;
    vehicleType: string;
    lat: number;
    lng: number;
  }): Promise<void> {
    const { driverId, city, vehicleType, lat, lng } = params;
    const key = this.geoKey(city, vehicleType);
    this.logger.log(
      `[GEOADD] key=${key} driver=${driverId} lat=${lat} lng=${lng}`,
    );
    await this.client.geoadd(key, lng, lat, driverId);
  }

  async removeDriverFromGeo(params: {
    driverId: string;
    city: string;
    vehicleType: string;
  }): Promise<void> {
    const { driverId, city, vehicleType } = params;
    const key = this.geoKey(city, vehicleType);
    this.logger.log(`[ZREM] key=${key} driver=${driverId}`);
    await this.client.zrem(key, driverId);
  }

  async updateDriverLocation(params: {
    driverId: string;
    city: string;
    vehicleType: string;
    lat: number;
    lng: number;
  }): Promise<void> {
    // For GEO, add again overwrites the previous coords
    await this.addDriverToGeo(params);
  }

  async findNearbyDrivers(params: {
    city: string;
    vehicleType: string;
    lat: number;
    lng: number;
    radiusKm: number;
    limit: number;
  }): Promise<string[]> {
    const { city, vehicleType, lat, lng, radiusKm, limit } = params;
    const key = this.geoKey(city, vehicleType);

    this.logger.log(
      `[GEOSEARCH] key=${key} lat=${lat} lng=${lng} radiusKm=${radiusKm} limit=${limit}`,
    );

    const res = await this.client.geosearch(
      key,
      'FROMLONLAT',
      lng,
      lat,
      'BYRADIUS',
      radiusKm,
      'km',
      'ASC',
      'COUNT',
      limit,
    );

    const driverIds = res as unknown as string[];

    this.logger.log(
      `[GEOSEARCH] key=${key} -> found ${driverIds.length} drivers`,
    );

    return driverIds;
  }
}
