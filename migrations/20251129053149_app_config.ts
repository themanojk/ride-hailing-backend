import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('app_config', (table) => {
    table
      .uuid('id')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));

    table.string('key').notNullable();           // e.g. 'ride.search.radius.default'
    table.string('scope').notNullable();         // e.g. 'global' or 'city:blr|vehicle:BIKE'
    table.text('value').notNullable();           // stored as string; cast in code
    table.text('description').nullable();

    table
      .uuid('updated_by')
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('SET NULL');

    table.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now());

    table.unique(['key', 'scope']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('app_config');
}
