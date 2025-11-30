import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import knex, { Knex } from 'knex';
import { KNEX_CONNECTION } from './database.tokens';

@Global()
@Module({
  providers: [
    {
      provide: KNEX_CONNECTION,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Knex => {
        return knex({
          client: 'pg',
          connection: {
            host: config.get<string>('DB_HOST'),
            port: config.get<number>('DB_PORT'),
            user: config.get<string>('DB_USER'),
            password: config.get<string>('DB_PASSWORD'),
            database: config.get<string>('DB_NAME'),
          },
          pool: { min: 2, max: 10 },
          migrations: {
            tableName: 'knex_migrations',
          },
        });
      },
    },
  ],
  exports: [KNEX_CONNECTION],
})
export class DatabaseModule {}
