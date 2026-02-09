const request = require('supertest');
const express = require('express');

// --- 1. JEST MOCK HOISTING FIXES ---
// We define mocks directly inside the factory to avoid "initialization before access" errors.
jest.mock('../../middleware/authorize', () => ({
  authorize: () => (req, res, next) => {
    // Simulate an authenticated ADMIN user
    req.user = { id: 'admin-uuid', role: 'ADMIN' };
    next();
  }
}));

jest.mock('../../services/emailService', () => ({
  transporter: {
    verify: jest.fn()
  }
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hashed_password')
}));

// --- 2. SETUP TEST APP ---
const adminRouter = require('../../routes/admin'); // Adjust if your route file is named differently

const mockKnex = Object.assign(jest.fn(() => mockKnex), {
  whereNull: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  first: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  returning: jest.fn().mockReturnThis(),
  raw: jest.fn().mockReturnThis(),
  fn: {
    now: jest.fn().mockReturnValue('mocked-now')
  }
});

const app = express();
app.use(express.json());
app.use('/admin', adminRouter(mockKnex));

// --- 3. TEST SUITE ---
describe('Admin Router Unit Tests', () => {
  
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /admin/users', () => {
    it('should fetch all non-deleted users', async () => {
      const mockUsers = [{ id: 1, name: 'User 1' }, { id: 2, name: 'User 2' }];
      mockKnex.whereNull.mockResolvedValueOnce(mockUsers);

      const res = await request(app).get('/admin/users');

      expect(res.statusCode).toBe(200);
      expect(res.body).toEqual(mockUsers);
      expect(mockKnex.whereNull).toHaveBeenCalledWith('deleted_at');
    });

    it('should return 500 on database error', async () => {
      mockKnex.whereNull.mockRejectedValueOnce(new Error('DB Fail'));
      const res = await request(app).get('/admin/users');
      expect(res.statusCode).toBe(500);
    });
  });

  describe('GET /admin/health-check', () => {
    const { transporter } = require('../../services/emailService');

    it('should show ONLINE status when everything works', async () => {
      mockKnex.raw.mockResolvedValueOnce(true); // DB Online
      transporter.verify.mockResolvedValueOnce(true); // Email Online

      const res = await request(app).get('/admin/health-check');

      expect(res.statusCode).toBe(200);
      expect(res.body.database).toBe('ONLINE');
      expect(res.body.emailService).toBe('ONLINE');
    });

    it('should return 207 if the database is offline', async () => {
      mockKnex.raw.mockRejectedValueOnce(new Error('No DB'));
      
      const res = await request(app).get('/admin/health-check');

      expect(res.statusCode).toBe(207);
      expect(res.body.database).toBe('OFFLINE');
    });
  });

  describe('POST /admin/users', () => {
    const newUser = { 
      name: 'New Guy', 
      email: 'new@example.com', 
      password: 'secretPassword', 
      role: 'CANDIDATE' 
    };

    it('should successfully create a new user', async () => {
      // 1. Check if exists (returns null)
      mockKnex.first.mockResolvedValueOnce(null);
      // 2. Insert result
      mockKnex.returning.mockResolvedValueOnce([{ id: 'new-u', name: 'New Guy' }]);

      const res = await request(app).post('/admin/users').send(newUser);

      expect(res.statusCode).toBe(201);
      expect(res.body.message).toBe("User created successfully");
      expect(res.body.user.id).toBe('new-u');
    });

    it('should fail if email already exists', async () => {
      mockKnex.first.mockResolvedValueOnce({ id: 'existing-id' });

      const res = await request(app).post('/admin/users').send(newUser);

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain("already exists");
    });
  });
});