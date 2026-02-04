const { submissionQueue } = require('../services/queueService');

module.exports = async (knexInstance) => {
  console.log('--- Starting Global Teardown ---');

  // 1. Close Redis Connections (BullMQ)
  try {
    const client = await submissionQueue.client;
    // Close the connection to the Redis server
    await client.quit();
    // Close the queue itself
    await submissionQueue.close();
    console.log('✅ Redis connections closed.');
  } catch (err) {
    console.error('❌ Error closing Redis:', err.message);
  }

  // 2. Close Knex Connection Pool
  if (knexInstance && typeof knexInstance.destroy === 'function') {
    try {
      await knexInstance.destroy();
      console.log('✅ Database connection pool destroyed.');
    } catch (err) {
      console.error('❌ Error destroying Knex:', err.message);
    }
  }

  console.log('--- Teardown Complete ---');
};