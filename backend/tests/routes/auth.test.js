const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const authRouter = require('../../routes/auth'); // Adjust path
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// 1. Mock Dependencies
const mockKnex = Object.assign(jest.fn(() => mockKnex), {
    where: jest.fn().mockReturnThis(),
    first: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
});

const mockEmailService = {
    sendResetEmail: jest.fn()
};

const mockLogger = {
    logAction: jest.fn()
};

jest.mock('bcrypt');
jest.mock('jsonwebtoken');
jest.mock('../utils/logger', () => mockLogger);
jest.mock('../services/emailService', () => mockEmailService);

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/auth', authRouter(mockKnex));

describe('Auth Router Unit Tests', () => {
    // Setup Environment Variables for testing
    process.env.NODE_ENV.ACCESS_TOKEN_SECRET = 'access_secret';
    process.env.NODE_ENV.REFRESH_TOKEN_SECRET = 'refresh_secret';
    process.env.NODE_ENV.RESET_TOKEN_SECRET = 'reset_secret';

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /login', () => {
        const loginData = { email: 'user@example.com', password: 'password123' };
        const mockUser = {
            id: 'u1',
            email: 'user@example.com',
            password: 'hashed_password',
            name: 'Test User',
            role: 'CANDIDATE',
            deleted_at: null
        };

        it('should return 200 and set a cookie on successful login', async () => {
            mockKnex.first.mockResolvedValueOnce(mockUser);
            bcrypt.compare.mockResolvedValueOnce(true);
            jwt.sign.mockReturnValue('mock_token');

            const res = await request(app)
                .post('/auth/login')
                .send(loginData);

            expect(res.statusCode).toBe(200);
            expect(res.body.accessToken).toBe('mock_token');
            expect(res.headers['set-cookie']).toBeDefined(); // Refresh Token
            expect(mockLogger.logAction).toHaveBeenCalled();
        });

        it('should return 401 for incorrect password', async () => {
            mockKnex.first.mockResolvedValueOnce(mockUser);
            bcrypt.compare.mockResolvedValueOnce(false);

            const res = await request(app)
                .post('/auth/login')
                .send(loginData);

            expect(res.statusCode).toBe(401);
            expect(res.body.error).toBe("Invalid email or password");
        });

        it('should return 403 for deactivated accounts', async () => {
            mockKnex.first.mockResolvedValueOnce({ ...mockUser, deleted_at: new Date() });
            bcrypt.compare.mockResolvedValueOnce(true);

            const res = await request(app)
                .post('/auth/login')
                .send(loginData);

            expect(res.statusCode).toBe(403);
            expect(res.body.error).toContain("deactivated");
        });
    });

    describe('POST /refresh', () => {
        it('should generate a new access token if refresh token is valid', async () => {
            const mockUser = { id: 'u1', email: 'user@example.com', role: 'CANDIDATE' };
            jwt.verify.mockReturnValueOnce({ id: 'u1' });
            mockKnex.first.mockResolvedValueOnce(mockUser);
            jwt.sign.mockReturnValue('new_access_token');

            const res = await request(app)
                .post('/auth/refresh')
                .set('Cookie', ['refreshToken=valid_refresh_token']);

            expect(res.statusCode).toBe(200);
            expect(res.body.accessToken).toBe('new_access_token');
        });

        it('should return 401 if no refresh token cookie is present', async () => {
            const res = await request(app).post('/auth/refresh');
            expect(res.statusCode).toBe(401);
        });
    });

    describe('POST /forgot-password', () => {
        it('should send a reset email if the user exists', async () => {
            mockKnex.first.mockResolvedValueOnce({ id: 'u1', email: 'user@example.com', name: 'User' });
            jwt.sign.mockReturnValue('reset_token');

            const res = await request(app)
                .post('/auth/forgot-password')
                .send({ email: 'user@example.com' });

            expect(res.statusCode).toBe(200);
            expect(mockEmailService.sendResetEmail).toHaveBeenCalled();
        });

        it('should return 200 even if user does not exist (Security best practice)', async () => {
            mockKnex.first.mockResolvedValueOnce(null);

            const res = await request(app)
                .post('/auth/forgot-password')
                .send({ email: 'nonexistent@example.com' });

            expect(res.statusCode).toBe(200);
            expect(mockEmailService.sendResetEmail).not.toHaveBeenCalled();
        });
    });

    describe('POST /reset-password', () => {
        const resetData = { token: 'valid_reset_token', password: 'newPassword123' };

        it('should update password when token is valid', async () => {
            // 1. Mock JWT verification returning a user ID
            jwt.verify.mockReturnValueOnce({ id: 'u1' });

            // 2. Mock Bcrypt hashing
            bcrypt.hash.mockResolvedValueOnce('new_hashed_password');

            // 3. Mock Knex update returning 1 row affected
            mockKnex.update.mockResolvedValueOnce(1);

            const res = await request(app)
                .post('/auth/reset-password')
                .send(resetData);

            expect(res.statusCode).toBe(200);
            expect(res.body.message).toBe("Password updated successfully.");

            // Verify DB was called with hashed password
            expect(mockKnex.update).toHaveBeenCalledWith(
                expect.objectContaining({ password: 'new_hashed_password' })
            );

            // Verify logger was called with the ID from the token
            const { logAction } = require('../utils/logger');
            expect(logAction).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                userId: 'u1',
                action: 'PASSWORD_UPDATE_SUCCESS'
            }));
        });

        it('should return 400 if the token is expired or tampered with', async () => {
            // Mock JWT verification throwing an error
            jwt.verify.mockImplementationOnce(() => {
                throw new Error('TokenExpired');
            });

            const res = await request(app)
                .post('/auth/reset-password')
                .send(resetData);

            expect(res.statusCode).toBe(400);
            expect(res.body.error).toBe("Token invalid or expired.");
        });

        it('should return 404 if the user in the token no longer exists', async () => {
            jwt.verify.mockReturnValueOnce({ id: 'non-existent-id' });
            bcrypt.hash.mockResolvedValueOnce('hashed');
            mockKnex.update.mockResolvedValueOnce(0); // 0 rows updated

            const res = await request(app)
                .post('/auth/reset-password')
                .send(resetData);

            expect(res.statusCode).toBe(404);
            expect(res.body.error).toBe("User not found.");
        });
    });

    afterAll(async () => {
        // If you are using a real test database:
        // await mockKnex.destroy(); 

        // If using BullMQ/Redis:
        const { submissionQueue } = require('../services/queueService');
        await submissionQueue.close();

        // Clear any pending timers from bcrypt/jwt
        jest.useRealTimers();
    });
});