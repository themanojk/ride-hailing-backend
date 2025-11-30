import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.string('city').nullable(); // simple tag like 'blr', 'mum', etc.
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rides', (table) => {
    table.dropColumn('city');
  });
}
