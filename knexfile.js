/**
 * Knex configuration.
 *
 * Database backend is chosen automatically:
 *   - DB_HOST empty  -> local SQLite file (development / fallback)
 *   - DB_HOST set    -> Amazon RDS MySQL (production)
 *
 * Both backends share the exact same migrations and seeds.
 */
require('dotenv').config();
const path = require('path');

const useMySQL = Boolean(process.env.DB_HOST && process.env.DB_HOST.trim());

// Ensure the local SQLite directory exists before any connection is made.
if (!useMySQL) {
  const fs = require('fs');
  fs.mkdirSync(path.join(__dirname, 'data'), { recursive: true });
}

const connection = useMySQL
  ? {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      charset: 'utf8mb4',
      connectTimeout: 15000
    }
  : {
      filename: path.join(__dirname, 'data', 'green_earth.sqlite')
    };

// TLS - required by TiDB Serverless, optional elsewhere (DB_SSL=1).
// A committed CA bundle (config/tidb-ca.pem) is used when present, otherwise
// Node's built-in trusted root store.
if (useMySQL && /^(1|true|yes)$/i.test(process.env.DB_SSL || '')) {
  const fs = require('fs');
  const caFile =
    process.env.DB_SSL_CA_FILE || path.join(__dirname, 'config', 'tidb-ca.pem');
  connection.ssl = fs.existsSync(caFile)
    ? { ca: fs.readFileSync(caFile, 'utf8'), rejectUnauthorized: true }
    : { rejectUnauthorized: true };
}

const base = {
  client: useMySQL ? 'mysql2' : 'better-sqlite3',
  connection,
  useNullAsDefault: true,
  migrations: {
    directory: path.join(__dirname, 'db', 'migrations'),
    tableName: 'knex_migrations'
  },
  seeds: {
    directory: path.join(__dirname, 'db', 'seeds')
  }
};

module.exports = {
  development: base,
  production: base,
  client: base.client
};
