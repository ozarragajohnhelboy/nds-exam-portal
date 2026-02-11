const jwt = require('jsonwebtoken');
const { refresh } = require('../../controllers/authController');
const knex = require('../../config/db'); 

// 1. Mock Dependencies
jest.mock('jsonwebtoken');
jest.mock('../../config/db');

describe('Auth Controller - refresh', () => {
  let req, res;

  beforeEach(() => {
    // Reset Express Mocks
    req = {
      cookies: { refreshToken: 'valid-refresh-token' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      clearCookie: jest.fn().mockReturnThis()
    };

    // Reset Environment Variables
    process.env.REFRESH_TOKEN_SECRET = 'refresh-secret';
    process.env.ACCESS_TOKEN_SECRET = 'access-secret';

    jest.clearAllMocks();
  });

  it('should return 401 if no refresh token cookie is present', async () => {
    req.cookies = {}; // No tokens
    await refresh(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: "No refresh token" });
  });

  it('should generate a new access token for a valid, active user', async () => {
    // 1. Mock JWT verify to return user ID
    jwt.verify.mockReturnValue({ id: 1 });

    // 2. Mock Knex lookup: knex('users').where().first()
    const mockUser = { id: 1, role: 'ADMIN', deleted_at: null };
    const mockFirst = jest.fn().mockResolvedValue(mockUser);
    const mockWhere = jest.fn().mockReturnValue({ first: mockFirst });
    knex.mockReturnValue({ where: mockWhere });

    // 3. Mock JWT sign to return a dummy access token
    jwt.sign.mockReturnValue('new-access-token');

    await refresh(req, res);

    expect(jwt.verify).toHaveBeenCalledWith('valid-refresh-token', 'refresh-secret');
    expect(knex).toHaveBeenCalledWith('users');
    expect(res.json).toHaveBeenCalledWith({ accessToken: 'new-access-token' });
  });

  it('should return 403 if user is soft-deleted', async () => {
    jwt.verify.mockReturnValue({ id: 1 });

    // Mock user that HAS a deleted_at timestamp
    const mockUser = { id: 1, deleted_at: new Date() };
    const mockFirst = jest.fn().mockResolvedValue(mockUser);
    const mockWhere = jest.fn().mockReturnValue({ first: mockFirst });
    knex.mockReturnValue({ where: mockWhere });

    await refresh(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: "User inactive or not found" });
  });

  it('should clear cookie and return 401 if refresh token is expired/invalid', async () => {
    // Force jwt.verify to throw an error
    jwt.verify.mockImplementation(() => {
      throw new Error('TokenExpired');
    });

    await refresh(req, res);

    expect(res.clearCookie).toHaveBeenCalledWith('refreshToken');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ message: "Invalid refresh token" });
  });
});