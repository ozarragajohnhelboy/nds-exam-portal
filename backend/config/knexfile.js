const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

module.exports = {
  development: {
    client: 'pg',
    connection: process.env.DATABASE_URL,
    migrations: { directory: path.join(__dirname, '../migrations') },
    seeds: { directory: path.join(__dirname, '../seeds') }
  },
  test: {
    client: 'postgresql',
    connection: {
      host: '127.0.0.1',
      user: 'test_user',
      password: 'test_password',
      database: 'test_db'
    }
  },

  production: {
    client: 'pg',
    connection: {
      // Use the socket path for 'host' in production
      host: process.env.DB_HOST || process.env.INSTANCE_UNIX_SOCKET,
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD || 'exampasswordnochar',
      database: process.env.POSTGRES_DB || 'nds-exam-db',
      port: 5432
    },
    pool: {
      min: 0, // Set to 0 so idle connections can close
      max: 10,
      acquireTimeoutMillis: 60000,
      createTimeoutMillis: 30000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200,
    },
    migrations: {
      directory: path.join(__dirname, '../migrations'),
      tableName: 'knex_migrations'
    },
    seeds: {
      directory: path.join(__dirname, '../seeds')
    }
  }
};