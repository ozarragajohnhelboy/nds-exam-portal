const { runCodeInDocker } = require('../services/codeRunnerService');
const fs = require('fs');
const { exec } = require('child_process');
const path = require('path');

// 1. Mock the file system and child_process
jest.mock('fs');
jest.mock('child_process', () => ({
    exec: jest.fn()
}));

describe('CodeRunnerService Unit Tests', () => {
    const mockTempDir = '/tmp/test-sandbox';
    const userCode = 'function sum(a, b) { return a + b; }';
    const testCase = 'sum(1, 2)';

    beforeEach(() => {
        jest.clearAllMocks();
        // Mock fs.existsSync to return true so it doesn't try to create real dirs
        fs.existsSync.mockReturnValue(true);
    });

    /**
     * HARNESS GENERATION TESTS
     */
    describe('Language Harness Generation', () => {
        it('should correctly write a Javascript harness file', async () => {
            const { exec } = require('child_process');
            exec.mockImplementation((cmd, opt, cb) => cb(null, { stdout: '3', stderr: '' }));

            await runCodeInDocker('javascript', userCode, testCase, mockTempDir);

            // Verify fs.writeFileSync was called with the JS harness logic
            expect(fs.writeFileSync).toHaveBeenCalledWith(
                expect.stringContaining('Solution.js'),
                expect.stringContaining('process.stdout.write'),
                expect.any(Object)
            );
        });

        it('should correctly write a Python harness file', async () => {
            const { exec } = require('child_process');
            exec.mockImplementation((cmd, opt, cb) => cb(null, { stdout: '3', stderr: '' }));

            await runCodeInDocker('python', 'def sum(a,b): return a+b', 'sum(1,2)', mockTempDir);

            expect(fs.writeFileSync).toHaveBeenCalledWith(
                expect.stringContaining('Solution.py'),
                expect.stringContaining('import sys'),
                expect.any(Object)
            );
        });
    });

    /**
     * DOCKER COMMAND CONSTRUCTION
     */
    describe('Docker Command Execution', () => {
        it('should construct the correct Docker CLI command with resource limits', async () => {
            const { exec } = require('child_process');
            exec.mockImplementation((cmd, opt, cb) => cb(null, { stdout: '3', stderr: '' }));

            await runCodeInDocker('javascript', userCode, testCase, mockTempDir);

            const lastCall = exec.mock.calls[0][0];
            
            // Security & Resource Checks
            expect(lastCall).toContain('--rm'); // Auto-remove container
            expect(lastCall).toContain('--net none'); // Disable networking
            expect(lastCall).toContain('--memory 256m'); // Memory limit
            expect(lastCall).toContain('runner-image'); // Correct image
            expect(lastCall).toContain('node Solution.js'); // Correct runner
        });
    });

    /**
     * ERROR & TIMEOUT HANDLING
     */
    describe('Error Handling', () => {
        it('should return success: false and isTimeout: true when execution exceeds 7s', async () => {
            const { exec } = require('child_process');
            // Mock a timeout error (exec error object has 'killed: true')
            const timeoutError = new Error('Command failed');
            timeoutError.killed = true;
            timeoutError.stderr = 'Killed by signal';
            
            exec.mockImplementation((cmd, opt, cb) => cb(timeoutError, { stdout: '', stderr: 'Killed' }));

            const result = await runCodeInDocker('javascript', userCode, testCase, mockTempDir);

            expect(result.success).toBe(false);
            expect(result.isTimeout).toBe(true);
        });

        it('should return success: false if code has a syntax error (stderr)', async () => {
            const { exec } = require('child_process');
            const syntaxError = new Error('SyntaxError');
            syntaxError.stderr = 'ReferenceError: sum is not defined';

            exec.mockImplementation((cmd, opt, cb) => cb(syntaxError, { stdout: '', stderr: syntaxError.stderr }));

            const result = await runCodeInDocker('javascript', userCode, testCase, mockTempDir);

            expect(result.success).toBe(false);
            expect(result.error).toContain('ReferenceError');
        });
    });
});