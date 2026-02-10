const { CloudTasksClient } = require('@google-cloud/tasks');
const client = new CloudTasksClient();

/**
 * Universal Cloud Task Creator
 * @param {string} queueName - The ID of the queue (e.g., 'grading-queue')
 * @param {string} endpoint - The relative path (e.g., '/worker/process')
 * @param {object} payload - The data to send to the worker
 */
async function createCloudTask(queueName, endpoint, payload) {

    // MOCKING FOR LOCAL DEBUG
    if (process.env.NODE_ENV === 'development') {
        console.log("--- LOCAL MOCK: Triggering Worker Directly ---");
        // Using dynamic import or fetch to call your own local port
        fetch(`http://localhost:5000${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).catch(err => console.error("Local mock failed:", err));

        return; // Exit early
    }

    const project = process.env.PROJECT_ID;
    const location = process.env.LOCATION || 'asia-southeast1';
    const backendUrl = process.env.BACKEND_URL;

    // Ensure backendUrl doesn't have a trailing slash
    const baseUrl = backendUrl.endsWith('/') ? backendUrl.slice(0, -1) : backendUrl;
    // Ensure endpoint starts with a slash
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    const parent = client.queuePath(project, location, queueName);
    const url = `${baseUrl}${path}`;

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
                audience: baseUrl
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