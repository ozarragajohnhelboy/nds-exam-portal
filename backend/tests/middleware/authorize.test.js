const jwt = require('jsonwebtoken');
const { authorize } = require('../../middleware/authorize');

// 1. Mock JWT
jest.mock('jsonwebtoken');

describe('Authorize Middleware', () => {
    let req, res, next;
    const secret = 'test-secret';

    beforeEach(() => {
        process.env.ACCESS_TOKEN_SECRET = secret;
        // Mocking Express objects
        req = {
            headers: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    describe('Token Extraction', () => {
        it('should return 401 if no Authorization header is present', () => {
            const middleware = authorize();
            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ message: 'Unauthorized: No token provided' });
        });

        it('should return 401 if token is the literal string "null"', () => {
            req.headers.authorization = 'Bearer null';
            const middleware = authorize();
            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ message: 'Unauthorized: Malformed token' });
        });
    });

    describe('Token Verification', () => {
        it('should attach user to req and call next() if token is valid', () => {
            const mockUser = { id: 1, email: 'test@nds.com', role: 'ADMIN', name: 'Admin User' };
            req.headers.authorization = 'Bearer valid-token';
            jwt.verify.mockReturnValue(mockUser);

            const middleware = authorize();
            middleware(req, res, next);

            expect(req.user).toEqual(mockUser);
            expect(next).toHaveBeenCalled();
        });

        it('should return 401 if token is expired', () => {
            req.headers.authorization = 'Bearer expired-token';
            const expiredError = new Error('expired');
            expiredError.name = 'TokenExpiredError';
            jwt.verify.mockImplementation(() => { throw expiredError; });

            const middleware = authorize();
            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ message: 'Token expired' });
        });
    });

    describe('RBAC (Role Based Access Control)', () => {
        it('should return 403 if user role is not included in required roles', () => {
            const mockUser = { id: 2, role: 'CANDIDATE' };
            req.headers.authorization = 'Bearer candidate-token';
            jwt.verify.mockReturnValue(mockUser);

            // Middleware requires ADMIN, but user is CANDIDATE
            const middleware = authorize(['ADMIN']);
            middleware(req, res, next);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith({ message: 'Forbidden: Insufficient permissions' });
        });

        it('should call next() if user role matches one of the required roles', () => {
            const mockUser = { id: 1, role: 'ADMIN' };
            req.headers.authorization = 'Bearer admin-token';
            jwt.verify.mockReturnValue(mockUser);

            const middleware = authorize(['ADMIN', 'SUPERUSER']);
            middleware(req, res, next);

            expect(next).toHaveBeenCalled();
        });
    });
});