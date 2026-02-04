const path = require('path');
const dotenv = require('dotenv');

// 1. IMPROVED ROUTING: Use absolute paths to find the .env files
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
// This assumes the worker is in a subfolder (like /workers/). 
// If it's in the same folder as the .env, remove the '../'
const envPath = path.resolve(__dirname, '../', envFile); 

const result = dotenv.config({ path: envPath });

if (result.error) {
    console.error(`❌ Worker could not load ${envFile} from ${envPath}`);
} else {
    console.log(`✅ Worker loaded environment: ${envFile}`);
}

const os = require('os');
const { Worker } = require('bullmq');
const fs = require('fs');
const { runCodeInDocker } = require('../services/codeRunnerService');

// 2. CONNECTION FIX: Double check the spelling of REDIST (with a T) in your .env.production
const connection = { 
    host: process.env.REDIST_SERVER_HOST || process.env.REDIS_SERVER_HOST, 
    port: parseInt(process.env.REDIST_SERVER_PORT || process.env.REDIS_SERVER_PORT) || 6379,
    // Redis on GCP Memorystore often requires a longer timeout
    connectTimeout: 30000 
};

// Debug log to catch "undefined" issues early
console.log(`📡 Worker connecting to Redis at ${connection.host}:${connection.port}`);

const worker = new Worker('code-exec', async (job) => {
    console.log(`🚀 WORKER STARTED: Processing job ${job.id}`);
    const { code, language, testCases } = job.data;
    
    // Use path.join for OS compatibility
    const tempDir = path.join(__dirname, '../temp', String(job.id));

    console.log(`📍 Job ${job.id}: Target directory is ${tempDir}`);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    try {
        let passed = 0;
        const details = [];

        // Check if testCases exists to prevent crashing
        if (!testCases || !Array.isArray(testCases)) {
            throw new Error("No test cases provided for this job.");
        }

        for (const test of testCases) {
            console.log(`🧪 Running: ${test.name || 'Unnamed test'}...`);
            const run = await runCodeInDocker(language, code, test.test_command, tempDir);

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

        return {
            passed,
            total: testCases.length,
            details
        };
    } catch (error) {
        console.error(`Worker execution error on job ${job.id}:`, error);
        throw error;
    } finally {
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    }
}, {
    connection,
    concurrency: os.cpus().length,
    lockDuration: 60000,
    stalledInterval: 30000
});

// LISTENERS
worker.on('ready', () => {
    console.log("✅ Worker System: Connected to Redis and waiting for jobs!");
});
worker.on('completed', (job) => console.log(`✅ Job ${job.id} completed.`));
worker.on('failed', (job, err) => console.error(`❌ Job ${job.id} failed: ${err.message}`));

module.exports = worker;