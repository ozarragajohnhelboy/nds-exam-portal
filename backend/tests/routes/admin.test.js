const request = require('supertest');
const express = require('express');
const adminRouter = require('../../routes/admin');
const bcrypt = require('bcryptjs');

// 1. Mock Dependencies
const mockKnex = Object.assign(jest.fn(() => mockKnex), {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    first: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    raw: jest.fn().mockResolvedValue({}),
});

const mockTransporter = {
    verify: jest.fn()
};

const mockQueue = {
    client: Promise.resolve({ ping: jest.fn() })
};

const mockCleanQueue = jest.fn();

// 2. Mock Middleware & Services
jest.mock('../../middleware/auth', () => ({
    authorize: () => (req, res, next) => {
        req.user = { id: 'admin-uuid', role: 'ADMIN' };
        next();
    }
}));

jest.mock('../services/emailService', () => ({
    transporter: mockTransporter
}));

jest.mock('../services/queueService', () => ({
    submissionQueue: mockQueue,
    cleanQueue: mockCleanQueue
}));

jest.mock('bcrypt');

const app = express();
app.use(express.json());
app.use('/admin', adminRouter(mockKnex));

describe('Admin Router Unit Tests', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    /**
     * HEALTH CHECK TESTS
     */
    describe('GET /health-check', () => {
        it('should return ONLINE for all services when healthy', async () => {
            mockKnex.raw.mockResolvedValueOnce(true);
            mockTransporter.verify.mockResolvedValueOnce(true);
            const redisPing = await mockQueue.client;
            redisPing.ping.mockResolvedValueOnce('PONG');

            const res = await request(app).get('/admin/health-check');

            expect(res.statusCode).toBe(200);
            expect(res.body.database).toBe('ONLINE');
            expect(res.body.emailService).toBe('ONLINE');
            expect(res.body.redis).toBe('ONLINE');
        });

        it('should return 207 if the database check fails', async () => {
            mockKnex.raw.mockRejectedValueOnce(new Error('DB Down'));
            
            const res = await request(app).get('/admin/health-check');

            expect(res.statusCode).toBe(207);
            expect(res.body.database).toBe('OFFLINE');
        });
    });

    /**
     * USER MANAGEMENT TESTS
     */
    describe('POST /users', () => {
        const newUser = {
            name: 'John Doe',
            email: 'john@example.com',
            password: 'password123',
            role: 'INTERVIEWER'
        };

        it('should create a user with a hashed password', async () => {
            // Mock: User doesn't exist yet
            mockKnex.first.mockResolvedValueOnce(null);
            bcrypt.hash.mockResolvedValueOnce('hashed_password');
            mockKnex.returning.mockResolvedValueOnce([{ id: 1, name: 'John Doe', email: 'john@example.com', role: 'INTERVIEWER' }]);

            const res = await request(app)
                .post('/admin/users')
                .send(newUser);

            expect(res.statusCode).toBe(201);
            expect(res.body.user).not.toHaveProperty('password');
            expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10);
            expect(mockKnex.insert).toHaveBeenCalledWith(expect.objectContaining({
                password: 'hashed_password'
            }));
        });

        it('should return 400 if user already exists', async () => {
            mockKnex.first.mockResolvedValueOnce({ id: 1, email: 'john@example.com' });

            const res = await request(app)
                .post('/admin/users')
                .send(newUser);

            expect(res.statusCode).toBe(400);
            expect(res.body.error).toBe("User with this email already exists");
        });
    });

    /**
     * SYSTEM SETTINGS TESTS
     */
    describe('PUT /settings', () => {
        it('should update settings and return the updated record', async () => {
            mockKnex.returning.mockResolvedValueOnce([{ id: 1, maintenance_mode: true }]);

            const res = await request(app)
                .put('/admin/settings')
                .send({ maintenance_mode: true });

            expect(res.statusCode).toBe(200);
            expect(mockKnex.update).toHaveBeenCalledWith({ maintenance_mode: true });
        });
    });

    /**
     * QUEUE MANAGEMENT TESTS
     */
    describe('POST /clear-queue', () => {
        it('should call cleanQueue for all states', async () => {
            const res = await request(app).post('/admin/clear-queue');

            expect(res.statusCode).toBe(200);
            expect(mockCleanQueue).toHaveBeenCalledWith('completed');
            expect(mockCleanQueue).toHaveBeenCalledWith('failed');
            expect(mockCleanQueue).toHaveBeenCalledWith('waiting');
        });
    });
});