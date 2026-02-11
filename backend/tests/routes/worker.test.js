const request = require('supertest');
const express = require('express');
const workerRoutes = require('../../routes/worker');

// Mock dependencies
const mockKnex = require('../../config/db');
const { processSubmission } = require('../../processors/submissionProcessor');

jest.mock('../../config/db');
jest.mock('../../processors/submissionProcessor');

const app = express();
app.use(express.json());
app.use('/api/worker', workerRoutes(mockKnex));

describe('Worker Routes', () => {

  describe('POST /execute-preview', () => {
    it('should update job_executions to FAILED and return 200 on handled error', async () => {
      const jobId = 'test-job-123';

      // 1. Force the processor to fail
      processSubmission.mockRejectedValue(new Error('Sandbox Timeout'));

      // 2. Setup the "Catch Block" Knex Mock
      // We need to ensure that when the code calls knex('job_executions'), it works.
      const mockUpdate = jest.fn().mockResolvedValue(1);
      const mockWhere = jest.fn().mockReturnValue({
        update: mockUpdate
      });
      // Ensure knex.fn.now() doesn't crash the code
      mockKnex.fn = {
        now: jest.fn().mockReturnValue('2026-02-11T00:00:00Z')
      };
      // This ensures that ANY call to knex(anything) returns our where/update chain
      mockKnex.mockReturnValue({
        where: mockWhere
      });

      // Silence the console error so our test output stays clean
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // 3. Execute
      const response = await request(app)
        .post('/api/worker/execute-preview')
        .send({ jobId, code: 'print(1)', language: 'python', testCases: '[]' });

      // 4. Verify
      expect(response.status).toBe(200);
      expect(response.text).toBe('Handled Error');
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        status: 'FAILED',
        error_message: 'Sandbox Timeout'
      }));

      consoleSpy.mockRestore();
    });
  });
});