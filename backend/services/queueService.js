const { Queue } = require('bullmq');
const connection = { host: process.env.REDIS_SERVER_HOST, port: process.env.REDIS_SERVER_PORT };

const submissionQueue = new Queue('code-exec', {
    connection,
    defaultJobOptions: {
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 500 },
        attempts: 3, // Retry failed jobs 3 times
        backoff: { type: 'exponential', delay: 1000 }
    },
    limiter: {
        max: 10,        // Max 10 jobs
        duration: 1000  // Per 1000 milliseconds (1 second)
    }
});

/**
 * Robust cleanup for the Admin Healthcheck
 */
async function cleanQueue() {
    try {
        // Purge all states to clear the "pipes"
        await Promise.all([
            submissionQueue.clean(0, 1000, 'completed'),
            submissionQueue.clean(0, 1000, 'failed'),
            submissionQueue.clean(0, 1000, 'wait'),
            submissionQueue.clean(0, 1000, 'active')
        ]);
        return { success: true };
    } catch (err) {
        console.error("Cleanup Error:", err);
        throw err;
    }
}

module.exports = { submissionQueue, cleanQueue };