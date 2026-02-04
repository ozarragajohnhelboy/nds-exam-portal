const { Queue } = require('bullmq');
const { submissionQueue, cleanQueue } = require('../services/queueService');

// 1. Mock BullMQ
jest.mock('bullmq', () => {
    const mQueue = {
        add: jest.fn(),
        clean: jest.fn().mockResolvedValue([]),
        close: jest.fn().mockResolvedValue(),
    };
    return {
        Queue: jest.fn(() => mQueue)
    };
});

describe('QueueService Unit Tests', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    /**
     * CONFIGURATION TESTS
     */
    describe('Queue Configuration', () => {
        it('should initialize the queue with the correct name and retry options', () => {
            expect(Queue).toHaveBeenCalledWith('code-exec', expect.objectContaining({
                defaultJobOptions: expect.objectContaining({
                    attempts: 3,
                    backoff: { type: 'exponential', delay: 1000 }
                })
            }));
        });

        it('should have retention policies set for completed and failed jobs', () => {
            const options = Queue.mock.calls[0][1].defaultJobOptions;
            expect(options.removeOnComplete.count).toBe(100);
            expect(options.removeOnFail.count).toBe(500);
        });
    });

    describe('Queue Configuration - Rate Limiting', () => {
        it('should have a rate limiter defined', () => {
            const queueOptions = Queue.mock.calls[0][1];

            expect(queueOptions.limiter).toBeDefined();
            expect(queueOptions.limiter.max).toBe(10);
            expect(queueOptions.limiter.duration).toBe(1000);
        });
    });

    /**
     * CLEANUP LOGIC TESTS
     */
    describe('cleanQueue()', () => {
        it('should call clean for all specific job states', async () => {
            const result = await cleanQueue();

            expect(result.success).toBe(true);

            // Check if clean was called for the 4 specific states
            const cleanedStates = submissionQueue.clean.mock.calls.map(call => call[2]);
            expect(cleanedStates).toContain('completed');
            expect(cleanedStates).toContain('failed');
            expect(cleanedStates).toContain('wait');
            expect(cleanedStates).toContain('active');
        });

        it('should throw an error if the underlying clean operation fails', async () => {
            submissionQueue.clean.mockRejectedValueOnce(new Error('Redis Connection Lost'));

            await expect(cleanQueue()).rejects.toThrow('Redis Connection Lost');
        });
    });
});