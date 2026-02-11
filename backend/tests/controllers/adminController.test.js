const { softDeleteUser } = require('../../controllers/adminController');

// We mock the database module. 
// Note: If your controller requires('../db/knex'), 
// make sure the path here matches exactly.
const knex = require('../../config/db'); 
jest.mock('../../config/db');

describe('Admin Controller - softDeleteUser', () => {
  let req, res;

  beforeEach(() => {
    // Reset Express Mocks
    req = {
      params: { id: 'user-123' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };

    jest.clearAllMocks();
  });

  it('should return 200 and a success message when user is deleted', async () => {
    // Setup the fluent mock: knex('users').where().update() -> returns 1
    const mockUpdate = jest.fn().mockResolvedValue(1);
    const mockWhere = jest.fn().mockReturnValue({ update: mockUpdate });
    knex.mockReturnValue({ where: mockWhere });

    await softDeleteUser(req, res);

    expect(knex).toHaveBeenCalledWith('users');
    expect(mockWhere).toHaveBeenCalledWith({ id: 'user-123' });
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      deleted_at: expect.any(Date)
    }));
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ message: "User deactivated" });
  });

  it('should return 404 if no rows were affected (user not found)', async () => {
    // Mock update to return 0 rows affected
    const mockUpdate = jest.fn().mockResolvedValue(0);
    const mockWhere = jest.fn().mockReturnValue({ update: mockUpdate });
    knex.mockReturnValue({ where: mockWhere });

    await softDeleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "User not found" });
  });

  it('should return 500 if the database throws an error', async () => {
    // Mock a database crash
    const mockWhere = jest.fn().mockImplementation(() => {
      throw new Error('DB Connection Timeout');
    });
    knex.mockReturnValue({ where: mockWhere });
    
    // Silence console.error for clean test output
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    await softDeleteUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Failed to deactivate user" });
    
    consoleSpy.mockRestore();
  });
});