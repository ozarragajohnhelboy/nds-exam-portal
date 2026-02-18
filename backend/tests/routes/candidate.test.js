const request = require('supertest');
const express = require('express');

// 1. Manually create the chainable mock
const mockKnex = jest.fn(() => mockKnex);
mockKnex.where = jest.fn().mockReturnThis();
mockKnex.select = jest.fn().mockReturnThis();
mockKnex.insert = jest.fn().mockReturnThis();
mockKnex.update = jest.fn().mockReturnThis();
mockKnex.returning = jest.fn().mockReturnThis();
mockKnex.first = jest.fn().mockReturnThis();
mockKnex.from = jest.fn().mockReturnThis();
mockKnex.join = jest.fn().mockReturnThis();
mockKnex.orderBy = jest.fn().mockReturnThis();
mockKnex.innerJoin = jest.fn().mockReturnThis();
mockKnex.onConflict = jest.fn().mockReturnThis();
mockKnex.merge = jest.fn().mockReturnThis();
mockKnex.del = jest.fn().mockReturnThis();

// Deterministic Date for Heartbeat
const FIXED_NOW = new Date('2026-02-12T00:10:00Z');
mockKnex.fn = {
  now: jest.fn(() => FIXED_NOW)
};


// 2. Mock the DB module
jest.mock('../../config/db', () => mockKnex);

const candidateRouter = require('../../routes/candidate');

// 3. Mock External Dependencies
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
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(FIXED_NOW);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /candidate/job-status/:jobId', () => {
    it('should return the status and results from the database', async () => {
      const mockResultData = { passed: 2, total: 2 };

      mockKnex.first.mockResolvedValueOnce({
        status: 'COMPLETED', // Note: Controller calls .toLowerCase()
        output: JSON.stringify(mockResultData),
        candidate_id: 'user-uuid-123'
      });

      const res = await request(app).get('/candidate/job-status/job-uuid-789');

      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('completed');
      // FIXED: Controller uses the key "results" (plural)
      expect(res.body.results).toEqual(mockResultData);
    });
  });

  describe('POST /candidate/exams/:examId/heartbeat', () => {
    it('should return remaining time based on started_at', async () => {
      // 10 minutes (600 seconds) ago
      const tenMinsAgo = new Date(FIXED_NOW.getTime() - 10 * 60 * 1000);

      mockKnex.first.mockResolvedValueOnce({
        started_at: tenMinsAgo,
        duration: 60, // 60 minutes = 3600 seconds
        id: 'assignment-id'
      });

      const res = await request(app).post('/candidate/exams/exam-uuid-123/heartbeat');

      expect(res.statusCode).toBe(200);
      // Math: (60 * 60) - 600 = 3000
      expect(res.body.remainingTime).toBe(3000);
    });
  });

  // Example of fixing the /execute test to match your code's insertResult[0] logic
  describe('POST /candidate/execute', () => {
    it('should create a PENDING record and return jobId', async () => {
      mockKnex.first.mockResolvedValueOnce({ id: 'q1', test_cases: '[]' });
      // Controller expects an array for insertResult
      mockKnex.returning.mockResolvedValueOnce(['job-uuid-789']);

      const res = await request(app)
        .post('/candidate/execute')
        .send({ code: 'print(1)', questionId: '3761dcc4-a85f-49ec-8f55-32ad82a30d46' });

      expect(res.statusCode).toBe(200);
      expect(res.body.jobId).toBe('job-uuid-789');
    });
  });

  describe('GET /candidate/exams', () => {
    it('should return assigned exams for the candidate', async () => {
      const mockAssignments = [
        { id: 'exam-1', title: 'Test Exam 1', durationMinutes: 60, status: 'NOT_STARTED' },
        { id: 'exam-2', title: 'Test Exam 2', durationMinutes: 90, status: 'IN_PROGRESS' }
      ];

      mockKnex.select.mockResolvedValueOnce(mockAssignments);

      const res = await request(app).get('/candidate/exams');

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockAssignments);
      expect(mockKnex.join).toHaveBeenCalledWith('exams as e', 'ea.exam_id', 'e.id');
      expect(mockKnex.where).toHaveBeenCalledWith('ea.candidate_id', 'user-uuid-123');
    });
  });
});