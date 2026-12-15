/**
 * Adds two features:
 *   - pages:    admin-editable bilingual content pages
 *               (affidated intro, allocation, transfer files)
 *   - prices:   daily-updated property price list (area x category x size)
 *
 * Runs identically on Amazon RDS (MySQL) and local SQLite.
 */
exports.up = async function (knex) {
  // ---------- Editable content pages ----------
  await knex.schema.createTable('pages', (t) => {
    t.increments('id');
    t.string('pkey', 50).notNullable().unique(); // affidated | allocation | transfer
    t.string('title_en', 255).notNullable().defaultTo('');
    t.string('title_ur', 255);
    t.text('body_en');
    t.text('body_ur');
    t.datetime('updated_at').defaultTo(knex.fn.now());
  });

  // ---------- Daily price list ----------
  await knex.schema.createTable('prices', (t) => {
    t.increments('id');
    t.string('area', 180).notNullable(); // society / sector, e.g. "DHA Phase 9 Prism"
    t.string('category', 20).notNullable().defaultTo('residential'); // residential | commercial
    t.string('size_label', 50).notNullable(); // display label, e.g. "5 Marla" / "1 Kanal"
    t.bigInteger('price').notNullable().defaultTo(0); // PKR
    t.integer('sort_order').notNullable().defaultTo(0);
    t.datetime('updated_at').defaultTo(knex.fn.now());
    t.index(['category']);
    t.index(['area']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('prices');
  await knex.schema.dropTableIfExists('pages');
};
