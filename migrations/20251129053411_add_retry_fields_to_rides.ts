import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.decimal('last_search_radius_km', 10, 2).nullable();
    table.integer('retry_count').notNullable().defaultTo(0);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.dropColumn('last_search_radius_km');
    table.dropColumn('retry_count');
  });
}
