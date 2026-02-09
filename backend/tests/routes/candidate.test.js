const request = require('supertest');
const express = require('express');

// --- 1. JEST MOCKS (HOISTED) ---
jest.mock('../../middleware/authorize', () => ({
  authorize: () => (req, res, next) => {
    // Simulate an authenticated CANDIDATE
    req.user = { id: 'c-123-uuid', role: 'CANDIDATE' };
    next();
  }
}));

jest.mock('../../services/cloudTaskService', () => ({
  createCloudTask: jest.fn().mockResolvedValue('mock-task-id')
}));

jest.mock('../../utils/logger', () => ({
  logAction: jest.fn()
}));

// --- 2. TEST SETUP ---
const candidateRouter = require('../../routes/candidate');

const mockKnex = Object.assign(jest.fn(() => mockKnex), {
  where: jest.fn().mockReturnThis(),
  join: jest.fn().mockReturnThis(),
  innerJoin: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  first: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  returning: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  onConflict: jest.fn().mockReturnThis(),
  merge: jest.fn().mockReturnThis(),
  transaction: jest.fn((cb) => cb(mockKnex)),
  fn: { now: () => '2026-02-10T00:00:00Z' }
});

const app = express();
app.use(express.json());
app.use('/candidate', candidateRouter(mockKnex));

describe('Candidate Router Unit Tests', () => {
  const { createCloudTask } = require('../../services/cloudTaskService');
  
  const validExamId = '550e8400-e29b-41d4-a716-446655440000'; // Valid UUID v4

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /candidate/exams', () => {
    it('should fetch assigned exams for the logged-in user', async () => {
      mockKnex.select.mockResolvedValueOnce([{ id: 1, title: 'NodeJS Test', status: 'NOT_STARTED' }]);
      
      const res = await request(app).get('/candidate/exams');
      
      expect(res.statusCode).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(mockKnex.where).toHaveBeenCalledWith('ea.candidate_id', 'c-123-uuid');
    });
  });

  describe('POST /candidate/exams/:id/submit', () => {
    it('should process submission through transaction and trigger cloud task', async () => {
      // Mock the submission ID return
      mockKnex.returning.mockResolvedValueOnce([{ id: 'sub-999' }]);

      const payload = {
        answers: [
          { question_id: 'q1', is_correct: true, answer: 'const x = 1;' },
          { question_id: 'q2', is_correct: false, answer: 'wrong answer' }
        ]
      };

      const res = await request(app)
        .post(`/candidate/exams/${validExamId}/submit`)
        .send(payload);

      expect(res.statusCode).toBe(200);
      expect(res.body.submissionId).toBe('sub-999');
      // Verify Cloud Task was triggered for grading
      expect(createCloudTask).toHaveBeenCalledWith('grading-queue', '/worker/process', { jobId: 'sub-999' });
    });
  });

  describe('POST /candidate/validate-answer', () => {
    it('should return passed: 1 for correct MCQ answer', async () => {
      mockKnex.first.mockResolvedValueOnce({
        type: 'MCQ',
        options: JSON.stringify([
          { text: 'A', is_correct: true },
          { text: 'B', is_correct: false }
        ])
      });

      const res = await request(app)
        .post('/candidate/validate-answer')
        .send({ questionId: 'q-1', answer: 'A' });

      expect(res.body.passed).toBe(1);
    });

    it('should handle array answers for multi-select MCQ', async () => {
        mockKnex.first.mockResolvedValueOnce({
            type: 'MCQ',
            options: JSON.stringify([
              { text: 'A', is_correct: true },
              { text: 'B', is_correct: true }
            ])
          });
    
          const res = await request(app)
            .post('/candidate/validate-answer')
            .send({ questionId: 'q-1', answer: ['A', 'B'] });
    
          expect(res.body.passed).toBe(1);
    });
  });

  describe('POST /candidate/exams/:id/heartbeat', () => {
    it('should calculate remaining time correctly', async () => {
      const now = new Date();
      const tenMinsAgo = new Date(now.getTime() - (10 * 60 * 1000));
      
      mockKnex.first.mockResolvedValueOnce({
        started_at: tenMinsAgo.toISOString(),
        duration: 60 // 60 minutes
      });

      const res = await request(app).post(`/candidate/exams/${validExamId}/heartbeat`);

      expect(res.statusCode).toBe(200);
      // 60min total - 10min elapsed = 50min (3000 seconds)
      // We allow a small buffer for execution time
      expect(res.body.remainingTime).toBeGreaterThan(2990);
      expect(res.body.remainingTime).toBeLessThan(3001);
    });

    it('should return expired status if time is up', async () => {
        const twoHoursAgo = new Date(Date.now() - (120 * 60 * 1000));
        mockKnex.first.mockResolvedValueOnce({
          id: 'ea-1',
          started_at: twoHoursAgo.toISOString(),
          duration: 60 // 60 minutes
        });
  
        const res = await request(app).post(`/candidate/exams/${validExamId}/heartbeat`);
  
        expect(res.body.status).toBe('expired');
        expect(res.body.remainingTime).toBe(0);
        expect(mockKnex.update).toHaveBeenCalledWith({ status: 'COMPLETED' });
      });
  });

  describe('POST /candidate/force-save', () => {
    it('should use upsert (onConflict) for emergency drafts', async () => {
      const res = await request(app)
        .post('/candidate/force-save')
        .send({ questionId: 'q-1', draft: { code: 'some code' } });

      expect(res.statusCode).toBe(200);
      expect(mockKnex.onConflict).toHaveBeenCalledWith(['candidate_id', 'question_id']);
    });
  });
});