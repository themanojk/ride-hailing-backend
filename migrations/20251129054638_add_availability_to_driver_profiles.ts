import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('driver_profiles', (table) => {
    table
      .string('status')
      .notNullable()
      .defaultTo('OFFLINE'); // OFFLINE | AVAILABLE | ON_TRIP

    table.string('city').nullable(); // simple identifier used in Redis keys

    table.timestamp('last_location_at', { useTz: true }).nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('driver_profiles', (table) => {
    table.dropColumn('status');
    table.dropColumn('city');
    table.dropColumn('last_location_at');
  });
}
