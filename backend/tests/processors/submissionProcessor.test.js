const { processSubmission } = require('../../processors/submissionProcessor');
const { runCodeInSandbox } = require('../../services/codeRunnerService');

// 1. Mock the Code Runner Service
jest.mock('../../services/codeRunnerService');

describe('Submission Processor - processSubmission', () => {
    const mockJobId = 'job-123';
    const mockJobData = {
        code: 'const add = (a, b) => a + b;',
        language: 'javascript',
        testCases: [
            { name: 'Test 1', test_command: 'add(1, 1)', expected_output: '2' },
            { name: 'Test 2', test_command: 'add(2, 2)', expected_output: '4' }
        ]
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should return success and full points if all test cases pass', async () => {
        runCodeInSandbox.mockImplementation((lang, code, cmd) => {
            if (cmd === 'add(1, 1)') return Promise.resolve({ success: true, output: '2' });
            if (cmd === 'add(2, 2)') return Promise.resolve({ success: true, output: '4' });
        });

        const result = await processSubmission(mockJobData, mockJobId);

        expect(result.success).toBe(true);
        expect(result.passed).toBe(2);
        expect(result.total).toBe(2);
        expect(result.details[0].passed).toBe(true);
        expect(result.details[1].passed).toBe(true);
    });

    it('should identify a "passed: false" if output does not match expected_output', async () => {
        runCodeInSandbox.mockResolvedValueOnce({ success: true, output: '2' });
        runCodeInSandbox.mockResolvedValueOnce({ success: true, output: '5' });

        const result = await processSubmission(mockJobData, mockJobId);

        expect(result.passed).toBe(1);
        expect(result.details[1].passed).toBe(false);
        expect(result.details[1].actual).toBe('5');
        expect(result.details[1].expected).toBe('4');
    });

    it('should handle sandbox execution errors (e.g., Syntax Error)', async () => {
        runCodeInSandbox.mockResolvedValue({ 
            success: false, 
            error: 'ReferenceError: a is not defined' 
        });

        const result = await processSubmission(mockJobData, mockJobId);

        expect(result.passed).toBe(0);
        expect(result.details[0].passed).toBe(false);
        expect(result.details[0].error).toBe('ReferenceError: a is not defined');
    });

    it('should correctly flag a timeout', async () => {
        runCodeInSandbox.mockResolvedValue({ 
            success: false, 
            isTimeout: true, 
            error: 'Execution Timed Out' 
        });

        const result = await processSubmission(mockJobData, mockJobId);

        expect(result.details[0].isTimeout).toBe(true);
        expect(result.details[0].passed).toBe(false);
    });

    it('should return success: false if testCases are missing or not an array', async () => {
        // --- FIX: Silence the expected console.error ---
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

        const badData = { code: '...', language: 'js', testCases: null };
        const result = await processSubmission(badData, mockJobId);

        expect(result.success).toBe(false);
        expect(result.error).toBe("No test cases provided");
        
        // Verify the log was actually triggered
        expect(consoleSpy).toHaveBeenCalled();

        // Restore console
        consoleSpy.mockRestore();
    });
});