const { CloudTasksClient } = require('@google-cloud/tasks');

// 1. Create the mock functions outside so they are accessible
const mockCreateTask = jest.fn();
const mockQueuePath = jest.fn();

// 2. Mock the module properly
jest.mock('@google-cloud/tasks', () => {
    return {
        CloudTasksClient: jest.fn().mockImplementation(() => ({
            // This ensures every 'new CloudTasksClient()' gets these mocks
            createTask: (...args) => mockCreateTask(...args),
            queuePath: (...args) => mockQueuePath(...args),
        })),
    };
});

// 3. Import the service AFTER the mock
const { createCloudTask } = require('../../services/cloudTaskService');

describe('CloudTaskService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        
        // 4. Set return values to be "iterable" (wrapped in an array)
        mockCreateTask.mockResolvedValue([{ name: 'projects/test/tasks/123' }]);
        mockQueuePath.mockReturnValue('projects/test/locations/asia/queues/my-queue');

        process.env.NODE_ENV = 'production';
        process.env.PROJECT_ID = 'ndsdata-internal';
        process.env.BACKEND_URL = 'https://backend.nds.com';
        process.env.SERVICE_ACCT_EMAIL = 'worker-sa@nds.iam.gserviceaccount.com';
        
        global.fetch = jest.fn().mockResolvedValue({ ok: true });
    });

    describe('Production Mode', () => {
        it('should correctly format the task and encode the payload in Base64', async () => {
            const payload = { jobId: 500 };
            const endpoint = '/worker/process';
            
            await createCloudTask('grading-queue', endpoint, payload);

            expect(mockCreateTask).toHaveBeenCalled();
            // This is the call: createTask({ parent, task })
            const [args] = mockCreateTask.mock.calls[0];
            const task = args.task;

            const expectedBase64 = Buffer.from(JSON.stringify(payload)).toString('base64');
            expect(task.httpRequest.body).toBe(expectedBase64);
            expect(task.httpRequest.url).toBe('https://backend.nds.com/worker/process');
            expect(task.httpRequest.oidcToken.serviceAccountEmail).toBe(process.env.SERVICE_ACCT_EMAIL);
        });

        it('should handle trailing slashes in BACKEND_URL correctly', async () => {
            process.env.BACKEND_URL = 'https://backend.nds.com/'; 
            await createCloudTask('q', 'path', {});
            
            const [args] = mockCreateTask.mock.calls[0];
            expect(args.task.httpRequest.url).toBe('https://backend.nds.com/path');
        });
    });

    describe('Development Mode (Local Mock)', () => {
        it('should trigger fetch directly and not call Cloud Tasks', async () => {
            process.env.NODE_ENV = 'development';
            const payload = { test: 'data' };

            await createCloudTask('my-queue', '/local-path', payload);

            expect(mockCreateTask).not.toHaveBeenCalled();
            expect(global.fetch).toHaveBeenCalledWith(
                'http://localhost:5000/local-path',
                expect.objectContaining({
                    method: 'POST',
                    body: JSON.stringify(payload)
                })
            );
        });
    });
});