import { Inject, Injectable } from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';
import { RideStatus } from '../common/enums/ride-status.enum';

export interface RideLog {
  id: string;
  ride_id: string;
  actor_type: 'DRIVER' | 'CUSTOMER' | 'SYSTEM' | 'ADMIN';
  actor_id?: string | null;
  action: string;
  from_status?: string | null;
  to_status?: string | null;
  metadata?: any;
  created_at?: Date | string;
}

@Injectable()
export class RideLogService {
  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
  ) {}

  async log(entry: {
    rideId: string;
    actorType: RideLog['actor_type'];
    actorId?: string | null;
    action: string;
    fromStatus?: RideStatus | string | null;
    toStatus?: RideStatus | string | null;
    metadata?: any;
  }): Promise<RideLog> {
    const [row] = await this.knex<RideLog>('ride_logs')
      .insert({
        ride_id: entry.rideId,
        actor_type: entry.actorType,
        actor_id: entry.actorId ?? null,
        action: entry.action,
        from_status: entry.fromStatus ?? null,
        to_status: entry.toStatus ?? null,
        metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
      })
      .returning('*');

    return row;
  }
}
