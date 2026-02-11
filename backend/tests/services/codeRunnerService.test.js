const fs = require('fs');
const { exec } = require('child_process');
const { runCodeInSandbox } = require('../../services/codeRunnerService');

// 1. Mock the File System
jest.mock('fs');
// 2. Mock child_process.exec
jest.mock('child_process', () => ({
    exec: jest.fn()
}));

describe('CodeRunnerService - runCodeInSandbox', () => {
    const mockJobId = 'test-job-123';
    const userCode = 'function add(a, b) { return a + b; }';
    const testCase = 'add(1, 2)';

    beforeEach(() => {
        jest.clearAllMocks();
        // Setup default fs mocks
        fs.existsSync.mockReturnValue(false);
        fs.mkdirSync.mockReturnValue(true);
        fs.writeFileSync.mockReturnValue(true);
        fs.rmSync.mockReturnValue(true);
    });

    it('should successfully execute JavaScript code', async () => {
        // Simulate a successful command execution
        exec.mockImplementation((cmd, options, callback) => {
            callback(null, { stdout: '3', stderr: '' });
        });

        const result = await runCodeInSandbox('javascript', userCode, testCase, mockJobId);

        expect(result.success).toBe(true);
        expect(result.output).toBe('3');
        // Ensure the correct command was sent to the shell
        expect(exec).toHaveBeenCalledWith(
            expect.stringContaining('node --max-old-space-size=128'),
            expect.any(Object),
            expect.any(Function)
        );
    });

    it('should return error for unsupported languages', async () => {
        const result = await runCodeInSandbox('cobol', userCode, testCase, mockJobId);
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Language cobol not supported');
    });

    it('should handle execution timeouts correctly', async () => {
        // Simulate a timeout (err.killed = true)
        const timeoutError = new Error('Process killed');
        timeoutError.killed = true;

        exec.mockImplementation((cmd, options, callback) => {
            callback(timeoutError, { stdout: '', stderr: '' });
        });

        const result = await runCodeInSandbox('python', 'print("hi")', 'test()', mockJobId);

        expect(result.success).toBe(false);
        expect(result.isTimeout).toBe(true);
        expect(result.error).toBe('Execution Timed Out (5s limit)');
    });

    it('should handle runtime errors (stderr)', async () => {
        // Simulate a syntax error or exception in user code
        const runtimeError = new Error('Command failed');
        runtimeError.stderr = 'ReferenceError: x is not defined';

        exec.mockImplementation((cmd, options, callback) => {
            callback(runtimeError, { stdout: '', stderr: 'ReferenceError: x is not defined' });
        });

        const result = await runCodeInSandbox('javascript', 'x + 1', 'test()', mockJobId);

        expect(result.success).toBe(false);
        expect(result.error).toBe('ReferenceError: x is not defined');
    });

    it('should clean up the temporary directory regardless of success or failure', async () => {
        exec.mockImplementation((cmd, options, callback) => {
            callback(null, { stdout: 'ok', stderr: '' });
        });

        await runCodeInSandbox('javascript', userCode, testCase, mockJobId);

        // Verify that rmSync was called to prevent memory leaks in /tmp
        expect(fs.rmSync).toHaveBeenCalled();
    });
});