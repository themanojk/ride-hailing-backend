import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { KNEX_CONNECTION } from '../database/database.tokens';
import { Knex } from 'knex';

export interface AppConfigRow {
  id: string;
  key: string;
  scope: string;
  value: string;
  description?: string | null;
  updated_by?: string | null;
  updated_at?: Date | string;
}

@Injectable()
export class SettingsService {
  constructor(
    @Inject(KNEX_CONNECTION) private readonly knex: Knex,
  ) {}

  private async findConfig(key: string, scope?: string): Promise<AppConfigRow | undefined> {
    // 1. If scope provided, try that first
    if (scope) {
      const scoped = await this.knex<AppConfigRow>('app_config')
        .where({ key, scope })
        .first();
      if (scoped) return scoped;
    }

    // 2. Fallback to global
    const global = await this.knex<AppConfigRow>('app_config')
      .where({ key, scope: 'global' })
      .first();

    return global;
  }

  async getString(key: string, scope?: string, fallback?: string): Promise<string> {
    const row = await this.findConfig(key, scope);
    if (!row) {
      if (fallback !== undefined) return fallback;
      throw new NotFoundException(`Config not found for key="${key}" scope="${scope ?? 'global'}"`);
    }
    return row.value;
  }

  async getNumber(key: string, scope?: string, fallback?: number): Promise<number> {
    const str = await this.getString(key, scope, fallback !== undefined ? String(fallback) : undefined);
    const num = Number(str);
    if (Number.isNaN(num)) {
      throw new Error(`Config "${key}" value "${str}" is not a valid number`);
    }
    return num;
  }

  async getBoolean(key: string, scope?: string, fallback?: boolean): Promise<boolean> {
    const str = await this.getString(
      key,
      scope,
      fallback !== undefined ? String(fallback) : undefined,
    );

    if (str === 'true' || str === '1') return true;
    if (str === 'false' || str === '0') return false;

    throw new Error(`Config "${key}" value "${str}" is not a valid boolean`);
  }

  // Admin helpers (create/update/list) – can be called from controller

  async listAll(): Promise<AppConfigRow[]> {
    return this.knex<AppConfigRow>('app_config')
      .orderBy('key', 'asc')
      .orderBy('scope', 'asc');
  }

  async upsertConfig(payload: {
    key: string;
    scope?: string;
    value: string;
    description?: string;
    updatedBy?: string;
  }): Promise<AppConfigRow> {
    const scope = payload.scope ?? 'global';

    const [row] = await this.knex<AppConfigRow>('app_config')
      .insert({
        key: payload.key,
        scope,
        value: payload.value,
        description: payload.description ?? null,
        updated_by: payload.updatedBy ?? null,
        updated_at: this.knex.fn.now(),
      })
      .onConflict(['key', 'scope'])
      .merge({
        value: payload.value,
        description: payload.description ?? null,
        updated_by: payload.updatedBy ?? null,
        updated_at: this.knex.fn.now(),
      })
      .returning('*');

    return row;
  }

  async getConfigRow(key: string, scope = 'global') {
    const row = await this.knex<AppConfigRow>('app_config')
      .where({ key, scope })
      .first();
    if (!row) throw new NotFoundException('Config not found');
    return row;
  }
}
