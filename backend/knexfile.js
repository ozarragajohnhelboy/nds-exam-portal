// Update with your config settings.
require('dotenv').config();
/**
 * @type { Object.<string, import("knex").Knex.Config> }
 */
module.exports = {

  development: {
    client: 'pg',
    connection: process.env.NODE_ENV.DATABASE_URL,
    migrations: { directory: './migrations' },
    seeds: { directory: './seeds' } // for initial data seeding
  },

  staging: {
    client: 'pg',
    connection: process.env.NODE_ENV.DATABASE_URL,
    pool: {
      min: 2,
      max: 10
    },
    migrations: {
      tableName: 'knex_migrations'
    }
  },

 production: {
    client: 'pg', // Ensure you are using 'pg'
    connection: {
      host: process.env.NODE_ENV.POSTGRES_IP,
      port: 5432,
      user: process.env.NODE_ENV.POSTGRES_USER,
      password: process.env.NODE_ENV.POSTGRES_PASSWORD, // Raw password here
      database: process.env.NODE_ENV.POSTGRES_DB,
      ssl: {
        rejectUnauthorized: false // Often required for GCP managed databases
      }
    },
    pool: {
      min: 0,
      max: 10,
      acquireTimeoutMillis: 30000 // Give it 30 seconds to try
    },
    migrations: {
      directory: './migrations',
      tableName: 'knex_migrations'
    }
  }
};
