/**
 * Adds per-section admin entries for the Affidavit / Allocation /
 * Transfer Files pages: bilingual content cards (title, body, optional
 * label + image) with a publish flag and sort order, shown as a
 * "Latest Updates" grid on the public pages.
 *
 * Runs identically on Amazon RDS (MySQL) and local SQLite.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('page_entries', (t) => {
    t.increments('id');
    t.string('pkey', 50).notNullable(); // affidated | allocation | transfer
    t.string('title_en', 255).notNullable().defaultTo('');
    t.string('title_ur', 255);
    t.text('body_en');
    t.text('body_ur');
    t.string('label_en', 100);
    t.string('label_ur', 100);
    t.string('image', 500);
    t.integer('sort_order').notNullable().defaultTo(0);
    t.boolean('is_published').notNullable().defaultTo(true);
    t.datetime('updated_at').defaultTo(knex.fn.now());
    t.index(['pkey']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('page_entries');
};
