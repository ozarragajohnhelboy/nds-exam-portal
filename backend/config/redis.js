const connection = {
  host: process.env.REDIS_SERVER_HOST,
  port: parseInt(process.env.REDIS_SERVER_PORT) || 6379,
  // If you are using GCP Memorystore, you don't need a password usually,
  // but if you are using a managed service, add it here:
  // password: process.env.REDIS_PASSWORD 
};

module.exports = connection;