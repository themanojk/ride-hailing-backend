import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('ride_logs', (table) => {
    table
      .uuid('id')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));

    table
      .uuid('ride_id')
      .notNullable()
      .references('id')
      .inTable('rides')
      .onDelete('CASCADE');

    table.string('actor_type').notNullable(); // DRIVER | CUSTOMER | SYSTEM | ADMIN
    table.uuid('actor_id').nullable();       // user id for driver/customer/admin

    table.string('action').notNullable();    // e.g. RIDE_REQUESTED, DRIVER_ACCEPTED, RIDE_SEARCH_RETRY
    table.string('from_status').nullable();
    table.string('to_status').nullable();

    table.jsonb('metadata').nullable();

    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());

    table.index(['ride_id']);
    table.index(['actor_type', 'actor_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('ride_logs');
}
