import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';
import { VehicleType } from '../common/enums/vehicle-type.enum';
import { CreatePricingDto } from './dto/create-pricing.dto';
import { UpdatePricingDto } from './dto/update-pricing.dto';
import { EstimateFareDto } from './dto/estimate-fare.dto';

export interface VehiclePricing {
  id: string;
  vehicle_type: VehicleType | string;
  base_fare: string | number;
  per_km: string | number;
  per_minute: string | number;
  min_fare: string | number;
  is_active: boolean;
  created_at?: Date | string;
  updated_at?: Date | string;
}

@Injectable()
export class PricingService {
  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
  ) {}

  private table() {
    return this.knex<VehiclePricing>('vehicle_pricing');
  }

  async create(dto: CreatePricingDto): Promise<VehiclePricing> {
    const existing = await this.table()
      .where({ vehicle_type: dto.vehicle_type })
      .first();
    if (existing) {
      throw new BadRequestException('Pricing for this vehicle type already exists');
    }

    const [row] = await this.table()
      .insert({
        vehicle_type: dto.vehicle_type,
        base_fare: dto.base_fare,
        per_km: dto.per_km,
        per_minute: dto.per_minute,
        min_fare: dto.min_fare,
        is_active: dto.is_active ?? true,
      })
      .returning('*');

    return row;
  }

  async findAll(): Promise<VehiclePricing[]> {
    return this.table().orderBy('vehicle_type', 'asc');
  }

  async findOne(vehicleType: VehicleType): Promise<VehiclePricing> {
    const row = await this.table()
      .where({ vehicle_type: vehicleType })
      .first();
    if (!row) {
      throw new NotFoundException('Pricing not found for this vehicle type');
    }
    return row;
  }

  async update(
    vehicleType: VehicleType,
    dto: UpdatePricingDto,
  ): Promise<VehiclePricing> {
    const existing = await this.table()
      .where({ vehicle_type: vehicleType })
      .first();
    if (!existing) {
      throw new NotFoundException('Pricing not found for this vehicle type');
    }

    const [row] = await this.table()
      .where({ vehicle_type: vehicleType })
      .update(
        {
          base_fare:
            dto.base_fare !== undefined ? dto.base_fare : existing.base_fare,
          per_km: dto.per_km !== undefined ? dto.per_km : existing.per_km,
          per_minute:
            dto.per_minute !== undefined
              ? dto.per_minute
              : existing.per_minute,
          min_fare: dto.min_fare !== undefined ? dto.min_fare : existing.min_fare,
          is_active:
            dto.is_active !== undefined ? dto.is_active : existing.is_active,
          updated_at: this.knex.fn.now(),
        },
      )
      .returning('*');

    return row;
  }

  async remove(vehicleType: VehicleType): Promise<void> {
    await this.table().where({ vehicle_type: vehicleType }).del();
  }

  // --- fare estimation used by rides ---

  async estimateFare(dto: EstimateFareDto): Promise<{
    vehicle_type: VehicleType;
    base_fare: number;
    per_km: number;
    per_minute: number;
    min_fare: number;
    distance_km: number;
    duration_min: number;
    estimated_fare: number;
  }> {
    const pricing = await this.table()
      .where({ vehicle_type: dto.vehicle_type, is_active: true })
      .first();

    if (!pricing) {
      throw new NotFoundException(
        `Active pricing not found for vehicle type ${dto.vehicle_type}`,
      );
    }

    const base_fare = Number(pricing.base_fare);
    const per_km = Number(pricing.per_km);
    const per_minute = Number(pricing.per_minute);
    const min_fare = Number(pricing.min_fare);

    const distanceComponent = dto.distance_km * per_km;
    const timeComponent = dto.duration_min * per_minute;

    let estimated = base_fare + distanceComponent + timeComponent;
    if (estimated < min_fare) {
      estimated = min_fare;
    }

    // optionally round to 2 decimal places
    estimated = Math.round(estimated * 100) / 100;

    return {
      vehicle_type: dto.vehicle_type,
      base_fare,
      per_km,
      per_minute,
      min_fare,
      distance_km: dto.distance_km,
      duration_min: dto.duration_min,
      estimated_fare: estimated,
    };
  }
}
