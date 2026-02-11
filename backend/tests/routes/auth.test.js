const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const knex = require('../../config/db');

// --- 1. JEST MOCKS (HOISTED) ---
// Define mocks directly in the factory to avoid ReferenceErrors
jest.mock('bcryptjs', () => ({
    compare: jest.fn(),
    hash: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
    sign: jest.fn(),
    verify: jest.fn()
}));

jest.mock('../../services/emailService', () => ({
    sendResetEmail: jest.fn()
}));

jest.mock('../../utils/logger', () => ({
    logAction: jest.fn()
}));

jest.mock('../../config/db');

// --- 2. TEST SETUP ---
const authRouter = require('../../routes/auth');

const mockKnex = Object.assign(jest.fn(() => mockKnex), {
    where: jest.fn().mockReturnThis(),
    first: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    fn: {
        now: jest.fn().mockReturnValue('mocked-now')
    }
});

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/auth', authRouter(mockKnex));

describe('Auth Router Unit Tests', () => {
    // Set dummy env variables for JWT
    process.env.ACCESS_TOKEN_SECRET = 'access_secret';
    process.env.REFRESH_TOKEN_SECRET = 'refresh_secret';
    process.env.RESET_TOKEN_SECRET = 'reset_secret';

    const bcrypt = require('bcryptjs');
    const jwt = require('jsonwebtoken');
    const { logAction } = require('../../utils/logger');
    const { sendResetEmail } = require('../../services/emailService');

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /auth/login', () => {
        const loginData = { email: 'test@example.com', password: 'password123' };
        const mockUser = {
            id: 'u1',
            email: 'test@example.com',
            password: 'hashed_password',
            name: 'Test User',
            role: 'CANDIDATE',
            deleted_at: null
        };

        it('should login successfully and set a refresh cookie', async () => {
            mockKnex.first.mockResolvedValueOnce(mockUser);
            bcrypt.compare.mockResolvedValueOnce(true);
            jwt.sign.mockReturnValue('mock_token');

            const res = await request(app).post('/auth/login').send(loginData);

            expect(res.statusCode).toBe(200);
            expect(res.body.accessToken).toBe('mock_token');
            expect(res.headers['set-cookie']).toBeDefined(); // Refresh token cookie
            expect(logAction).toHaveBeenCalled();
        });

        it('should return 401 for wrong credentials', async () => {
            mockKnex.first.mockResolvedValueOnce(mockUser);
            bcrypt.compare.mockResolvedValueOnce(false);

            const res = await request(app).post('/auth/login').send(loginData);

            expect(res.statusCode).toBe(401);
            expect(res.body.error).toBe("Invalid email or password");
        });

        it('should return 403 when user is soft-deleted', async () => {
            // ... previous mock setup ...
            const mockFirst = jest.fn().mockResolvedValue({
                id: 'user-123',
                deleted_at: '2026-02-12T00:00:00Z'
            });
            const mockWhere = jest.fn().mockReturnValue({ first: mockFirst });

            // Now 'knex' is defined and can be used to set the mock value
            knex.mockReturnValue({ where: mockWhere });

            const res = await request(app)
                .post('/auth/refresh')
                .set('Cookie', ['refreshToken=valid-token']);

            expect(res.statusCode).toBe(403);
        });
    });

    describe('POST /auth/refresh', () => {
        it('should rotate tokens if refresh cookie is valid', async () => {
            jwt.verify.mockReturnValueOnce({ id: 'u1' });
            mockKnex.first.mockResolvedValueOnce({ id: 'u1', role: 'CANDIDATE' });
            jwt.sign.mockReturnValue('new_token');

            const res = await request(app)
                .post('/auth/refresh')
                .set('Cookie', ['refreshToken=valid_old_token']);

            expect(res.statusCode).toBe(200);
            expect(res.body.accessToken).toBe('new_token');
            expect(res.headers['set-cookie']).toBeDefined();
        });

        it('should return 401 if no cookie present', async () => {
            const res = await request(app).post('/auth/refresh');
            expect(res.statusCode).toBe(401);
        });
    });

    describe('POST /auth/logout', () => {
        it('should clear the refresh token cookie', async () => {
            const res = await request(app).post('/auth/logout');
            expect(res.statusCode).toBe(200);
            // Check if cookie set to empty/expired
            expect(res.headers['set-cookie'][0]).toContain('refreshToken=;');
        });
    });

    describe('POST /auth/forgot-password', () => {
        it('should send email if user exists but return 200 regardless', async () => {
            mockKnex.first.mockResolvedValueOnce({ id: 'u1', email: 'test@example.com' });

            const res = await request(app)
                .post('/auth/forgot-password')
                .send({ email: 'test@example.com' });

            expect(res.statusCode).toBe(200);
            expect(sendResetEmail).toHaveBeenCalled();
            expect(res.body.message).toContain("If an account exists");
        });

        it('should not send email if user does not exist but still return 200', async () => {
            mockKnex.first.mockResolvedValueOnce(null);

            const res = await request(app)
                .post('/auth/forgot-password')
                .send({ email: 'fake@example.com' });

            expect(res.statusCode).toBe(200);
            expect(sendResetEmail).not.toHaveBeenCalled();
        });
    });

    describe('POST /auth/reset-password', () => {
        it('should update password with valid token', async () => {
            jwt.verify.mockReturnValueOnce({ id: 'u1' });
            bcrypt.hash.mockResolvedValueOnce('new_hash');
            mockKnex.update.mockResolvedValueOnce(1); // 1 row updated

            const res = await request(app)
                .post('/auth/reset-password')
                .send({ token: 'good_token', password: 'newPassword123' });

            expect(res.statusCode).toBe(200);
            expect(res.body.message).toContain("updated successfully");
        });

        it('should return 400 for expired tokens', async () => {
            jwt.verify.mockImplementationOnce(() => { throw new Error('Expired'); });

            const res = await request(app)
                .post('/auth/reset-password')
                .send({ token: 'bad_token', password: 'newPassword123' });

            expect(res.statusCode).toBe(400);
        });
    });
});