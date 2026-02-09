const request = require('supertest');
const express = require('express');
const interviewerRouter = require('../../routes/interviewer');

// Mock Knex
const mockKnex = Object.assign(jest.fn(() => mockKnex), {
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  delete: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  first: jest.fn().mockReturnThis(),
  returning: jest.fn().mockReturnThis(),
  join: jest.fn().mockReturnThis(),
  leftJoin: jest.fn().mockReturnThis(),
  groupBy: jest.fn().mockReturnThis(),
  raw: jest.fn(val => val),
  fn: { now: () => '2023-01-01T00:00:00Z' },
  transaction: jest.fn((cb) => cb(mockKnex))
});

// Mock Auth Middleware
jest.mock('../../middleware/auth', () => ({
  authorize: () => (req, res, next) => {
    req.user = { id: 'interviewer-123', role: 'INTERVIEWER' };
    next();
  }
}));

const app = express();
app.use(express.json());
app.use('/interviewer', interviewerRouter(mockKnex));

describe('Interviewer Router', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  /**
   * 1. QUESTION BANK TESTS
   */
  describe('Question Management', () => {
    it('POST /questions - should create a new question', async () => {
      mockKnex.returning.mockResolvedValueOnce(['new-id']);
      
      const res = await request(app)
        .post('/interviewer/questions')
        .send({ title: 'Sum', content: 'Add a and b', test_cases: [] });

      expect(res.statusCode).toBe(201);
      expect(res.body.id).toBe('new-id');
      expect(mockKnex.insert).toHaveBeenCalledWith(expect.objectContaining({ title: 'Sum' }));
    });

    it('DELETE /questions/:id - should block deletion if question is in an exam', async () => {
      // Simulate question being in use
      mockKnex.first.mockResolvedValueOnce({ exam_id: 'exam-1' });

      const res = await request(app).delete('/interviewer/questions/q-123');

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('template');
    });
  });

  /**
   * 2. EXAM TEMPLATE TESTS
   */
  describe('Exam Management', () => {
    it('POST /exams - should create exam and link questions in a transaction', async () => {
      mockKnex.returning.mockResolvedValueOnce([{ id: 'exam-001' }]);

      const res = await request(app)
        .post('/interviewer/exams')
        .send({ title: 'Backend Skill Test', question_ids: ['q1', 'q2'] });

      expect(res.statusCode).toBe(201);
      expect(mockKnex.transaction).toHaveBeenCalled();
    });
  });

  /**
   * 3. SCORECARD & GRADING LOGIC TESTS
   */
  describe('Manual Review / Scorecard', () => {
    it('POST /scorecard - should calculate weighted points for CODING questions', async () => {
      // Mock question types
      mockKnex.select.mockResolvedValueOnce([
        { id: 'q1', type: 'CODING' },
        { id: 'q2', type: 'MCQ' }
      ]);
      
      mockKnex.update.mockResolvedValueOnce(1); // 1 row updated

      const ratings = {
        'q1': 3, // 3 stars = 0.6 points
        'q2': 1  // MCQ Correct = 1 point
      };

      const res = await request(app)
        .post('/interviewer/scorecard')
        .send({ submission_id: 'sub-999', ratings, comments: 'Good work' });

      expect(res.statusCode).toBe(200);
      expect(res.body.final_score).toBe("1.60"); // (3/5) + 1
      expect(res.body.out_of).toBe(2);
    });

    it('POST /scorecard - should return 400 if ratings are missing', async () => {
      const res = await request(app)
        .post('/interviewer/scorecard')
        .send({ submission_id: 'sub-123' });

      expect(res.statusCode).toBe(400);
    });
  });
});