const request = require('supertest');
const express = require('express');

// --- 1. JEST MOCKS (HOISTED) ---
jest.mock('../../middleware/authorize', () => ({
  authorize: () => (req, res, next) => {
    // Simulate an authenticated INTERVIEWER
    req.user = { id: 'interviewer-123', role: 'INTERVIEWER' };
    next();
  }
}));

// --- 2. TEST SETUP ---
const interviewerRouter = require('../../routes/interviewer');

// Enhanced mock for transactions and raw queries
const mockTrx = jest.fn().mockImplementation((cb) => cb(mockKnex));
const mockKnex = Object.assign(jest.fn(() => mockKnex), {
  select: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  del: jest.fn().mockReturnThis(),
  returning: jest.fn().mockReturnThis(),
  first: jest.fn().mockReturnThis(),
  join: jest.fn().mockReturnThis(),
  leftJoin: jest.fn().mockReturnThis(),
  groupBy: jest.fn().mockReturnThis(),
  raw: jest.fn((str) => str),
  transaction: mockTrx,
  fn: { now: () => 'mock-timestamp' }
});

const app = express();
app.use(express.json());
app.use('/interviewer', interviewerRouter(mockKnex));

describe('Interviewer Router Unit Tests', () => {
  
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Question Management', () => {
    it('GET /questions - should fetch questions ordered by creation', async () => {
      mockKnex.orderBy.mockResolvedValueOnce([{ id: 1, title: 'JS Basics' }]);
      const res = await request(app).get('/interviewer/questions');
      expect(res.statusCode).toBe(200);
      expect(res.body[0].title).toBe('JS Basics');
    });

    it('POST /questions - should stringify JSON fields (test_cases/options)', async () => {
      mockKnex.returning.mockResolvedValueOnce([99]);
      const newQuestion = {
        title: 'New MCQ',
        type: 'MCQ',
        options: ['A', 'B']
      };

      const res = await request(app).post('/interviewer/questions').send(newQuestion);
      
      expect(res.statusCode).toBe(201);
      // Verify that the insert call stringified the options array
      expect(mockKnex.insert).toHaveBeenCalledWith(expect.objectContaining({
        options: JSON.stringify(['A', 'B']),
        type: 'MCQ'
      }));
    });
  });

  describe('Exam Templates & Transactions', () => {
    it('GET /candidates - should fetch all candidates ordered by name', async () => {
      const mockCandidates = [
        { id: 1, name: 'Alice Candidate', email: 'alice@example.com' },
        { id: 2, name: 'Bob Candidate', email: 'bob@example.com' }
      ];
      mockKnex.orderBy.mockResolvedValueOnce(mockCandidates);
      
      const res = await request(app).get('/interviewer/candidates');
      
      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockCandidates);
      expect(mockKnex.where).toHaveBeenCalledWith('role', 'CANDIDATE');
      expect(mockKnex.orderBy).toHaveBeenCalledWith('name', 'asc');
    });

    it('POST /exams - should use a transaction to create exam and links', async () => {
      // Mock the ID returned by the first insert in the transaction
      mockKnex.returning.mockResolvedValueOnce([{ id: 500 }]);
      
      const res = await request(app).post('/interviewer/exams').send({
        title: 'Midterm',
        duration: 60,
        question_ids: [1, 2]
      });

      expect(res.statusCode).toBe(201);
      expect(mockKnex.transaction).toHaveBeenCalled();
    });
  });

  describe('Scorecard & Complex Logic', () => {
    it('POST /scorecard - should calculate weighted scores for CODING questions', async () => {
      // 1. Mock Fetching Question Types
      mockKnex.select.mockResolvedValueOnce([
        { id: 'q1', type: 'CODING' },
        { id: 'q2', type: 'MCQ' }
      ]);
      // 2. Mock Submission Update
      mockKnex.update.mockResolvedValueOnce(1);

      const res = await request(app).post('/interviewer/scorecard').send({
        submission_id: 'sub-1',
        ratings: { 
          'q1': 3, // 3/5 stars = 0.6 points
          'q2': 1  // Correct = 1.0 points
        },
        comments: 'Good effort'
      });

      expect(res.statusCode).toBe(200);
      expect(res.body.final_score).toBe("1.60"); // (3/5) + 1
      expect(mockKnex.update).toHaveBeenCalledWith(expect.objectContaining({
        manual_score: "1.60",
        status: 'REVIEWED'
      }));
    });

    it('POST /scorecard - should return 404 if submission doesn\'t exist', async () => {
      mockKnex.select.mockResolvedValueOnce([{ id: 'q1', type: 'MCQ' }]);
      mockKnex.update.mockResolvedValueOnce(0); // 0 rows updated

      const res = await request(app).post('/interviewer/scorecard').send({
        submission_id: 'missing',
        ratings: { 'q1': 1 }
      });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('Delete Logic', () => {
    it('DELETE /questions/:id - should prevent deletion if question is in an exam', async () => {
      // Mock finding an association
      mockKnex.first.mockResolvedValueOnce({ exam_id: 10 });

      const res = await request(app).delete('/interviewer/questions/1');

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain("part of an exam template");
      expect(mockKnex.del).not.toHaveBeenCalled();
    });
  });
});
