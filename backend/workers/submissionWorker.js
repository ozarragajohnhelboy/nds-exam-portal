const path = require('path');
const dotenv = require('dotenv');

// ROUTING: Tell dotenv which file to load based on the environment
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
dotenv.config({ path: path.resolve(__dirname, '../', envFile) });

const os = require('os');
const { Worker } = require('bullmq');
const fs = require('fs');
const path = require('path');
const { runCodeInDocker } = require('../services/codeRunnerService');

const connection = { 
    host: process.env.REDIST_SERVER_HOST, 
    port: parseInt(process.env.REDIST_SERVER_PORT) || 6379 
};

const worker = new Worker('code-exec', async (job) => {
    console.log(`🚀 WORKER STARTED: Processing job ${job.id}`);
    const { code, language, testCases } = job.data;
    const tempDir = path.resolve(process.cwd(), 'temp', String(job.id));

    console.log(`📍 Job ${job.id}: Target directory is ${tempDir}`);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    try {
        let passed = 0;
        const details = [];

        for (const test of testCases) {
            console.log(`🧪 Running: ${test.name} with command: ${test.test_command}`);
            const run = await runCodeInDocker(language, code, test.test_command, tempDir);

            // Normalize outputs for comparison
            const actual = String(run.output || '').trim();
            const expected = String(test.expected_output || '').trim();

            const isCorrect = run.success && actual === expected;
            if (isCorrect) passed++;

            details.push({
                name: test.name || `Test Case`,
                passed: isCorrect,
                actual: actual,
                expected: expected,
                error: run.error || null
            });
        }

        // The return value is stored in Redis 'returnvalue' for the frontend to poll
        return {
            passed,
            total: testCases.length,
            details
        };
    } catch (error) {
        console.error(`Worker execution error:`, error);
        throw error;
    } finally {
        // Always cleanup files
        if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    }
}, {
    connection,
    concurrency: os.cpus().length,
    lockDuration: 60000,
    stalledInterval: 30000
});

// LISTENERS
worker.on('ready', () => {
    console.log("✅ Worker System: Connected and waiting for jobs!");
});
worker.on('completed', (job) => console.log(`✅ Job ${job.id} completed.`));
worker.on('failed', (job, err) => console.error(`❌ Job ${job.id} failed: ${err.message}`));

module.exports = worker;