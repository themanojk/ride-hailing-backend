import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // users
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('full_name').notNullable();
    table.string('phone', 20).notNullable().unique();
    table.string('email').unique().nullable();
    table
      .enu('role', ['CUSTOMER', 'DRIVER', 'ADMIN'], {
        useNative: true,
        enumName: 'user_role',
      })
      .notNullable();
    table.string('password_hash').nullable(); // if you support password login
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  // customer_profiles
  await knex.schema.createTable('customer_profiles', (table) => {
    table
      .uuid('id')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('preferred_language', 10).nullable();
    table.boolean('is_verified').defaultTo(false);
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  // driver_profiles
  await knex.schema.createTable('driver_profiles', (table) => {
    table
      .uuid('id')
      .primary()
      .defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('vehicle_type').notNullable(); // e.g. BIKE, SEDAN, SUV
    table.string('vehicle_number').notNullable();
    table.string('license_number').nullable();
    table
      .enu('verification_status', ['PENDING', 'APPROVED', 'REJECTED'], {
        useNative: true,
        enumName: 'driver_verification_status',
      })
      .notNullable()
      .defaultTo('PENDING');
    table.boolean('is_available').notNullable().defaultTo(false);
    table.decimal('current_lat', 10, 6).nullable();
    table.decimal('current_lng', 10, 6).nullable();
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  // rides
  await knex.schema.createTable('rides', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    table
      .uuid('customer_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('RESTRICT');

    table
      .uuid('driver_id')
      .nullable()
      .references('id')
      .inTable('users')
      .onDelete('SET NULL');

    table.decimal('pickup_lat', 10, 6).notNullable();
    table.decimal('pickup_lng', 10, 6).notNullable();
    table.string('pickup_address').notNullable();

    table.decimal('drop_lat', 10, 6).notNullable();
    table.decimal('drop_lng', 10, 6).notNullable();
    table.string('drop_address').notNullable();

    table
      .enu(
        'status',
        [
          'REQUESTED',
          'DRIVER_ASSIGNED',
          'DRIVER_ARRIVED',
          'STARTED',
          'COMPLETED',
          'CANCELLED',
        ],
        { useNative: true, enumName: 'ride_status' },
      )
      .notNullable()
      .defaultTo('REQUESTED');

    table.decimal('estimated_fare', 10, 2).nullable();
    table.decimal('final_fare', 10, 2).nullable();

    table
      .enu(
        'payment_status',
        ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
        { useNative: true, enumName: 'payment_status' },
      )
      .notNullable()
      .defaultTo('PENDING');

    table.timestamp('requested_at', { useTz: true }).defaultTo(knex.fn.now());
    table.timestamp('accepted_at', { useTz: true }).nullable();
    table.timestamp('started_at', { useTz: true }).nullable();
    table.timestamp('completed_at', { useTz: true }).nullable();
    table.timestamp('cancelled_at', { useTz: true }).nullable();
    table.string('cancellation_reason').nullable();
  });

  // payments
  await knex.schema.createTable('payments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('ride_id')
      .notNullable()
      .references('id')
      .inTable('rides')
      .onDelete('CASCADE');

    table.decimal('amount', 10, 2).notNullable();
    table.string('currency', 10).notNullable().defaultTo('INR');

    table.string('provider').notNullable(); // e.g. RAZORPAY, STRIPE
    table.string('provider_payment_id').nullable();
    table.string('provider_order_id').nullable();

    table
      .enu(
        'status',
        ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'],
        { useNative: true, enumName: 'payment_record_status' },
      )
      .notNullable()
      .defaultTo('PENDING');

    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('payments');
  await knex.schema.dropTableIfExists('rides');
  await knex.schema.dropTableIfExists('driver_profiles');
  await knex.schema.dropTableIfExists('customer_profiles');
  await knex.schema.dropTableIfExists('users');

  await knex.raw('DROP TYPE IF EXISTS payment_record_status');
  await knex.raw('DROP TYPE IF EXISTS payment_status');
  await knex.raw('DROP TYPE IF EXISTS ride_status');
  await knex.raw('DROP TYPE IF EXISTS driver_verification_status');
  await knex.raw('DROP TYPE IF EXISTS user_role');
}
