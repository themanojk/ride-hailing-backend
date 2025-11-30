import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('app_config', (table) => {
    table.string('label').nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('app_config', (table) => {
    table.dropColumn('label');
  });
}
