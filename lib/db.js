/**
 * Database bootstrap.
 * Picks the backend from knexfile.js:
 *   - local SQLite file when DB_HOST is empty
 *   - Amazon RDS MySQL when DB_HOST is set
 */
const fs = require('fs');
const path = require('path');
const knexLib = require('knex');
const config = require('../knexfile');

const env = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const cfg = config[env];

if (cfg.client === 'better-sqlite3') {
  fs.mkdirSync(path.dirname(cfg.connection.filename), { recursive: true });
}

const knex = knexLib(cfg);

/** Convert DB values that MySQL returns as strings into numbers. */
function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

module.exports = knex;
module.exports.num = num;
