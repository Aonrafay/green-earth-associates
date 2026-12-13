/**
 * Initial schema for Green Earth Associates.
 * Runs identically on Amazon RDS (MySQL) and local SQLite.
 */
exports.up = async function (knex) {
  // ---------- Admins ----------
  await knex.schema.createTable('admins', (t) => {
    t.increments('id');
    t.string('username', 100).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('name', 150).notNullable().defaultTo('');
    t.datetime('created_at').defaultTo(knex.fn.now());
  });

  // ---------- Settings (key/value, bilingual) ----------
  await knex.schema.createTable('settings', (t) => {
    t.increments('id');
    t.string('skey', 100).notNullable().unique();
    t.text('value_en');
    t.text('value_ur');
  });

  // ---------- Properties ----------
  await knex.schema.createTable('properties', (t) => {
    t.increments('id');
    t.string('slug', 200).notNullable().unique();
    t.string('purpose', 20).notNullable().defaultTo('sale'); // sale | rent
    t.string('type', 30).notNullable().defaultTo('plot'); // plot | house | apartment | commercial
    t.string('title_en', 255).notNullable();
    t.string('title_ur', 255);
    t.text('description_en');
    t.text('description_ur');
    t.string('city', 100).notNullable();
    t.string('area', 180).notNullable();
    t.bigInteger('price').notNullable().defaultTo(0);
    t.string('currency', 10).notNullable().defaultTo('PKR');
    t.float('size_value').defaultTo(0);
    t.string('size_unit', 20).notNullable().defaultTo('marla'); // marla | kanal | sqft | sqyd
    t.integer('beds').notNullable().defaultTo(0);
    t.integer('baths').notNullable().defaultTo(0);
    t.text('features'); // JSON array of strings
    t.string('status', 20).notNullable().defaultTo('published'); // published | draft
    t.boolean('is_featured').notNullable().defaultTo(false);
    t.integer('views').notNullable().defaultTo(0);
    t.datetime('created_at').defaultTo(knex.fn.now());
    t.datetime('updated_at').defaultTo(knex.fn.now());
    t.index(['city']);
    t.index(['type']);
    t.index(['purpose']);
    t.index(['status']);
    t.index(['is_featured']);
  });

  // ---------- Property images ----------
  await knex.schema.createTable('property_images', (t) => {
    t.increments('id');
    t.integer('property_id').unsigned().notNullable();
    t.string('filename', 255).notNullable();
    t.integer('sort_order').notNullable().defaultTo(0);
    t.boolean('is_primary').notNullable().defaultTo(false);
    t.index(['property_id']);
    t.foreign('property_id').references('properties.id').onDelete('CASCADE');
  });

  // ---------- Blog posts ----------
  await knex.schema.createTable('posts', (t) => {
    t.increments('id');
    t.string('slug', 220).notNullable().unique();
    t.string('title_en', 255).notNullable();
    t.string('title_ur', 255);
    t.text('excerpt_en');
    t.text('excerpt_ur');
    t.text('body_en');
    t.text('body_ur');
    t.string('category', 100).notNullable().defaultTo('News');
    t.string('cover_image', 255);
    t.string('status', 20).notNullable().defaultTo('published'); // published | draft
    t.datetime('published_at').defaultTo(knex.fn.now());
    t.datetime('created_at').defaultTo(knex.fn.now());
    t.datetime('updated_at').defaultTo(knex.fn.now());
    t.index(['status']);
    t.index(['category']);
  });

  // ---------- Inquiries / leads ----------
  await knex.schema.createTable('inquiries', (t) => {
    t.increments('id');
    t.string('name', 150).notNullable();
    t.string('email', 200).notNullable().defaultTo('');
    t.string('phone', 50).notNullable().defaultTo('');
    t.integer('property_id').unsigned().nullable();
    t.string('subject', 255).notNullable().defaultTo('');
    t.text('message').notNullable();
    t.boolean('is_read').notNullable().defaultTo(false);
    t.boolean('is_resolved').notNullable().defaultTo(false);
    t.datetime('created_at').defaultTo(knex.fn.now());
    t.index(['is_read']);
    t.index(['property_id']);
    t.foreign('property_id').references('properties.id').onDelete('SET NULL');
  });

  // ---------- Team members ----------
  await knex.schema.createTable('team_members', (t) => {
    t.increments('id');
    t.string('name_en', 150).notNullable();
    t.string('name_ur', 150);
    t.string('role_en', 180).notNullable();
    t.string('role_ur', 180);
    t.string('photo', 255);
    t.string('phone', 50).notNullable().defaultTo('');
    t.string('email', 200).notNullable().defaultTo('');
    t.integer('sort_order').notNullable().defaultTo(0);
    t.datetime('created_at').defaultTo(knex.fn.now());
    t.index(['sort_order']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('team_members');
  await knex.schema.dropTableIfExists('inquiries');
  await knex.schema.dropTableIfExists('posts');
  await knex.schema.dropTableIfExists('property_images');
  await knex.schema.dropTableIfExists('properties');
  await knex.schema.dropTableIfExists('settings');
  await knex.schema.dropTableIfExists('admins');
};
