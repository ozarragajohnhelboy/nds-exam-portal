const request = require('supertest');
const express = require('express');
const candidateRouter = require('../../routes/candidate'); // Adjust path as needed

// 1. Mocks
const mockKnex = {
  transaction: jest.fn((cb) => cb(mockKnex)),
  fn: { now: () => '2026-02-10T00:00:00Z' },
  where: jest.fn().mockReturnThis(),
  join: jest.fn().mockReturnThis(),
  innerJoin: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  first: jest.fn(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  returning: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  del: jest.fn().mockReturnThis(),
};

jest.mock('../../middleware/authorize', () => ({
  authorize: () => (req, res, next) => {
    req.user = { id: 'user-uuid-123', role: 'CANDIDATE' };
    next();
  },
}));

jest.mock('../../services/cloudTaskService', () => ({
  createCloudTask: jest.fn().mockResolvedValue('task-123'),
}));

jest.mock('../../utils/logger', () => ({
  logAction: jest.fn().mockResolvedValue(true),
}));

const app = express();
app.use(express.json());
app.use('/candidate', candidateRouter(mockKnex));

describe('Candidate API Endpoints', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /candidate/execute', () => {
    it('should create a PENDING record and trigger a cloud task', async () => {
      const mockQuestionId = '3761dcc4-a85f-49ec-8f55-32ad82a30d46';
      const mockJobId = 'job-uuid-789';

      // Mock finding the question
      mockKnex.first.mockResolvedValueOnce({ id: mockQuestionId, test_cases: '[]' });
      // Mock inserting the job execution
      mockKnex.returning.mockResolvedValueOnce([mockJobId]);

      const res = await request(app)
        .post('/candidate/execute')
        .send({ code: 'console.log("hello")', questionId: mockQuestionId });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.jobId).toBe(mockJobId);
      expect(mockKnex.insert).toHaveBeenCalledWith(expect.objectContaining({
        status: 'PENDING'
      }));
    });

    it('should return 404 if question does not exist', async () => {
      mockKnex.first.mockResolvedValueOnce(null);
      const res = await request(app)
        .post('/candidate/execute')
        .send({ code: '...', questionId: '00000000-0000-0000-0000-000000000000' });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /candidate/job-status/:jobId', () => {
    it('should return the status and result from the database', async () => {
      const mockResult = { passed: 2, total: 2 };
      mockKnex.first.mockResolvedValueOnce({
        status: 'COMPLETED',
        output: JSON.stringify(mockResult),
        candidate_id: 'user-uuid-123'
      });

      const res = await request(app).get('/candidate/job-status/job-uuid-789');

      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('COMPLETED');
      expect(res.body.result).toEqual(mockResult);
    });

    it('should return 404 if the job ID is invalid or belongs to another user', async () => {
      mockKnex.first.mockResolvedValueOnce(null);
      const res = await request(app).get('/candidate/job-status/wrong-uuid');

      expect(res.statusCode).toBe(404);
      expect(res.body.error).toBe('Job record not found');
    });
  });

  describe('POST /candidate/exams/:id/heartbeat', () => {
    it('should return remaining time based on started_at', async () => {
      const now = new Date();
      const tenMinsAgo = new Date(now.getTime() - 10 * 60 * 1000);
      
      mockKnex.first.mockResolvedValueOnce({
        started_at: tenMinsAgo.toISOString(),
        duration: 60 // 1 hour
      });

      const res = await request(app).post('/candidate/exams/some-exam-uuid/heartbeat');

      expect(res.statusCode).toBe(200);
      // Expected: 3600s (1hr) - 600s (10m) = 3000s
      expect(res.body.remainingTime).toBeCloseTo(3000, -1);
    });
  });
});