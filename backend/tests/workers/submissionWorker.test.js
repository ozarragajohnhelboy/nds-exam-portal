const { Worker } = require('bullmq');
const fs = require('fs');
const { runCodeInDocker } = require('../services/codeRunnerService');

// 1. Mock Dependencies
jest.mock('bullmq', () => ({
    Worker: jest.fn().mockImplementation((name, processor) => ({
        processor, // Export the processor so we can call it manually in tests
        on: jest.fn()
    }))
}));

jest.mock('fs', () => ({
    existsSync: jest.fn(),
    mkdirSync: jest.fn(),
    rmSync: jest.fn()
}));

jest.mock('../services/codeRunnerService', () => ({
    runCodeInDocker: jest.fn()
}));

describe('Submission Worker Unit Tests', () => {
    let workerProcessor;
    const mockJob = {
        id: 'job-123',
        data: {
            code: 'function add(a, b) { return a + b; }',
            language: 'javascript',
            testCases: [
                { name: 'Test 1', test_command: 'add(1, 2)', expected_output: '3' },
                { name: 'Test 2', test_command: 'add(10, 5)', expected_output: '15' }
            ]
        }
    };

    beforeEach(() => {
        jest.clearAllMocks();
        const workerInstance = require('../workers/submissionWorker');
        workerProcessor = workerInstance.processor;
        fs.existsSync.mockReturnValue(false); // Default to directory not existing
    });

    it('should calculate correct pass rate and details for successful runs', async () => {
        // Mock Docker returning correct answers
        runCodeInDocker.mockResolvedValueOnce({ success: true, output: '3' });
        runCodeInDocker.mockResolvedValueOnce({ success: true, output: '15' });

        const result = await workerProcessor(mockJob);

        expect(result.passed).toBe(2);
        expect(result.total).toBe(2);
        expect(result.details[0].passed).toBe(true);
        expect(runCodeInDocker).toHaveBeenCalledTimes(2);
    });

    it('should mark test as failed if output does not match expected_output', async () => {
        // First test passes, second test returns wrong result
        runCodeInDocker.mockResolvedValueOnce({ success: true, output: '3' });
        runCodeInDocker.mockResolvedValueOnce({ success: true, output: '100' }); // Wrong

        const result = await workerProcessor(mockJob);

        expect(result.passed).toBe(1);
        expect(result.details[1].passed).toBe(false);
        expect(result.details[1].actual).toBe('100');
    });

    it('should handle Docker execution errors gracefully', async () => {
        runCodeInDocker.mockResolvedValueOnce({ 
            success: false, 
            error: 'SyntaxError: Unexpected token', 
            output: '' 
        });

        const result = await workerProcessor(mockJob);

        expect(result.passed).toBe(0);
        expect(result.details[0].error).toBe('SyntaxError: Unexpected token');
    });

    it('should always cleanup the temp directory in the finally block', async () => {
        runCodeInDocker.mockRejectedValue(new Error('Unexpected Crash'));
        fs.existsSync.mockReturnValue(true);

        try {
            await workerProcessor(mockJob);
        } catch (e) {
            // Expected error
        }

        // Verify cleanup happens regardless of the catch
        expect(fs.rmSync).toHaveBeenCalledWith(
            expect.stringContaining('job-123'), 
            expect.objectContaining({ recursive: true })
        );
    });
});