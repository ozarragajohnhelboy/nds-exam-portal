const { CloudTasksClient } = require('@google-cloud/tasks');

const config = {};
if (process.env.NODE_ENV !== 'production') {
  config.port = 8123;
  config.servicePath = 'localhost';
  config.sslCreds = require('@grpc/grpc-js').credentials.createInsecure();
}

const client = new CloudTasksClient();

/**
 * Universal Cloud Task Creator
 * @param {string} queueName - The ID of the queue (e.g., 'grading-queue')
 * @param {string} endpoint - The relative path (e.g., '/worker/process')
 * @param {object} payload - The data to send to the worker
 */
async function createCloudTask(queueName, endpoint, payload) {
    const project = process.env.PROJECT_ID;
    const location = process.env.LOCATION || 'asia-southeast1';
    const backendUrl = process.env.BACKEND_URL; // e.g., https://your-app-xyz.a.run.app

    const parent = client.queuePath(project, location, queueName);
    const url = `${backendUrl}${endpoint}`;

    const task = {
        httpRequest: {
            httpMethod: 'POST',
            url,
            headers: {
                'Content-Type': 'application/json',
            },
            body: Buffer.from(JSON.stringify(payload)).toString('base64'),
            oidcToken: {
                serviceAccountEmail: process.env.SERVICE_ACCT_EMAIL,
            },
        },
    };

    try {
        const [response] = await client.createTask({ parent, task });
        console.log(`[CLOUD TASKS] Task created: ${response.name} for ${endpoint}`);
        return response.name;
    } catch (error) {
        console.error(`[CLOUD TASKS] Error creating task:`, error.message);
        throw error;
    }
}

module.exports = { createCloudTask };