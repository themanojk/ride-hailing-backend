import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('vehicle_pricing', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    table.string('vehicle_type').notNullable().unique(); // e.g. BIKE, SEDAN, SUV

    table.decimal('base_fare', 10, 2).notNullable();        // flat fee
    table.decimal('per_km', 10, 2).notNullable();           // per km
    table.decimal('per_minute', 10, 2).notNullable();       // per minute
    table.decimal('min_fare', 10, 2).nullable();            // optional minimum fare

    table.boolean('is_active').notNullable().defaultTo(true);

    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('vehicle_pricing');
}
