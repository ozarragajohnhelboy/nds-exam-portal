const request = require('supertest');
const express = require('express');
const candidateRouter = require('../../routes/candidate'); // Adjust path

// 1. Mock Dependencies
const mockKnex = Object.assign(jest.fn(() => mockKnex), {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    join: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    first: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    transaction: jest.fn((cb) => cb(mockKnex)),
    fn: { now: () => 'mock-date' }
});

const mockQueue = {
    add: jest.fn(),
    getJob: jest.fn()
};

// 2. Mock Middleware
jest.mock('../middleware/auth', () => ({
    authorize: () => (req, res, next) => {
        req.user = { id: 'c0a80101-0000-0000-0000-000000000001', role: 'CANDIDATE' };
        next();
    }
}));

jest.mock('../services/queueService', () => ({
    submissionQueue: mockQueue
}));

const app = express();
app.use(express.json());
app.use('/candidate', candidateRouter(mockKnex));

describe('Candidate Router Unit Tests', () => {
    
    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /exams', () => {
        it('should fetch assigned exams for the user', async () => {
            mockKnex.where.mockReturnValueOnce([{ id: 1, title: 'Python Test', status: 'NOT_STARTED' }]);
            
            const res = await request(app).get('/candidate/exams');
            
            expect(res.statusCode).toBe(200);
            expect(Array.isArray(res.body)).toBeTruthy();
            expect(mockKnex).toHaveBeenCalledWith('exam_assignments as ea');
        });
    });

    describe('POST /exams/:id/start', () => {
        const validExamId = '4009a242-7a5c-48c6-b333-6625849842f1';

        it('should return 400 for invalid UUID format', async () => {
            const res = await request(app).post('/candidate/exams/invalid-id/start');
            expect(res.statusCode).toBe(400);
            expect(res.body.error).toContain('Invalid Protocol Format');
        });

        it('should initialize a session if status is NOT_STARTED', async () => {
            mockKnex.first.mockResolvedValueOnce({ id: 'assignment-1', status: 'NOT_STARTED' });
            
            const res = await request(app).post(`/candidate/exams/${validExamId}/start`);
            
            expect(res.statusCode).toBe(200);
            expect(mockKnex.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'IN_PROGRESS' }));
        });
    });

    describe('POST /validate-answer', () => {
        it('should correctly validate a Multiple Choice Answer', async () => {
            mockKnex.first.mockResolvedValueOnce({
                id: 'q1',
                type: 'MULTIPLE_CHOICE',
                options: JSON.stringify([
                    { text: 'A', is_correct: false },
                    { text: 'B', is_correct: true }
                ])
            });

            const res = await request(app)
                .post('/candidate/validate-answer')
                .send({ questionId: 'q1', answer: 'B' });

            expect(res.body.passed).toBe(1);
            expect(res.body.details[0].passed).toBe(true);
        });

        it('should validate Identification answers case-insensitively', async () => {
            mockKnex.first.mockResolvedValueOnce({
                id: 'q2',
                type: 'IDENTIFICATION',
                correct_answer: 'NodeJS'
            });

            const res = await request(app)
                .post('/candidate/validate-answer')
                .send({ questionId: 'q2', answer: 'nodejs ' }); // Testing trim and lowercase

            expect(res.body.passed).toBe(1);
        });
    });

    describe('POST /execute (Coding)', () => {
        it('should add a coding task to the Redis queue', async () => {
            mockKnex.first.mockResolvedValueOnce({
                id: 'q3',
                test_cases: JSON.stringify([{ input: '1', expected: '1' }])
            });
            mockQueue.add.mockResolvedValueOnce({ id: 'job-123' });

            const res = await request(app)
                .post('/candidate/execute')
                .send({ questionId: 'q3', code: 'print(1)', language: 'python' });

            expect(res.statusCode).toBe(200);
            expect(res.body.jobId).toBe('job-123');
            expect(mockQueue.add).toHaveBeenCalled();
        });
    });
});