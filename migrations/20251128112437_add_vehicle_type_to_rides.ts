import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.string('vehicle_type').notNullable().defaultTo('BIKE');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.dropColumn('vehicle_type');
  });
}
