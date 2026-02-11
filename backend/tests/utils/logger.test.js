const { logAction } = require('../../utils/logger');

describe('Logger Service - logAction', () => {
  let mockKnex;
  let mockReq;

  beforeEach(() => {
    // 1. Setup Knex Mock (Fluent Interface)
    mockKnex = jest.fn().mockReturnValue({
      insert: jest.fn().mockResolvedValue([1]) // Simulates successful insert
    });

    // 2. Setup Express Request Mock
    mockReq = {
      ip: '127.0.0.1',
      get: jest.fn().mockReturnValue('Mozilla/5.0 (Test Browser)')
    };

    jest.clearAllMocks();
  });

  it('should insert an audit log with correctly formatted metadata', async () => {
    const logData = {
      userId: 'user-123',
      action: 'LOGIN_SUCCESS',
      resource: 'auth',
      req: mockReq
    };

    await logAction(mockKnex, logData);

    // Verify Knex was called with the correct table
    expect(mockKnex).toHaveBeenCalledWith('audit_logs');

    // Verify the insert data
    const insertMock = mockKnex().insert;
    expect(insertMock).toHaveBeenCalledWith(expect.objectContaining({
      user_id: 'user-123',
      action: 'LOGIN_SUCCESS',
      resource: 'auth'
    }));

    // Verify Metadata parsing
    const insertedArgs = insertMock.mock.calls[0][0];
    const metadata = JSON.parse(insertedArgs.metadata);
    expect(metadata.ip).toBe('127.0.0.1');
    expect(metadata.userAgent).toBe('Mozilla/5.0 (Test Browser)');
  });

  it('should not throw an error if the database insert fails', async () => {
    // Force the database to fail
    mockKnex().insert.mockRejectedValue(new Error('Database Down'));
    
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const logData = {
      userId: 'user-123',
      action: 'FAILED_ACTION',
      resource: 'test',
      req: mockReq
    };

    // This should resolve even if DB fails because of the internal try/catch
    await expect(logAction(mockKnex, logData)).resolves.not.toThrow();

    expect(consoleSpy).toHaveBeenCalledWith(
      "Audit Log Failed:",
      "Database Down"
    );

    consoleSpy.mockRestore();
  });

  it('should handle missing req gracefully (optional defense)', async () => {
    // Test if code breaks if req.get is called on an undefined object
    // This identifies if you need more defensive coding in logger.js
    const logData = { userId: '1', action: 'TEST', resource: 'R', req: { ip: '::1', get: () => null } };
    
    await logAction(mockKnex, logData);
    expect(mockKnex().insert).toHaveBeenCalled();
  });
});