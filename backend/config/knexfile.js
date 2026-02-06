/**
 * @type { Object.<string, import("knex").Knex.Config> }
 */
module.exports = {

  development: {
    client: 'pg',
    connection: process.env.DATABASE_URL,
    migrations: { directory: './migrations' },
    seeds: { directory: './seeds' }
  },

  production: {
    client: 'pg',
    connection: {
      // CLOUD RUN CHANGE: Use 'host' as the path to the Unix socket
      // The format is usually /cloudsql/PROJECT_ID:REGION:INSTANCE_NAME
      host: process.env.INSTANCE_CONNECTION_NAME 
            ? `/cloudsql/${process.env.INSTANCE_CONNECTION_NAME}` 
            : process.env.POSTGRES_IP, 
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,
      // No SSL object needed when using Unix Sockets
    },
    pool: {
      min: 1, // Cloud Run instances are ephemeral; keeping 1 warm is helpful
      max: 10,
      acquireTimeoutMillis: 30000,
      // IMPORTANT: Add an idle timeout to help close connections 
      // when Cloud Run scales down or throttles the CPU.
      idleTimeoutMillis: 10000 
    },
    migrations: {
      directory: './migrations',
      tableName: 'knex_migrations'
    }
  }
};