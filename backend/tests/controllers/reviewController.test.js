const { updateReviewStatus } = require('../../controllers/reviewController');
const knex = require('../../config/db'); 
jest.mock('../../config/db');

describe('Review Controller - updateReviewStatus', () => {
    let req, res;

    beforeEach(() => {
        req = {
            params: { submissionId: 'sub-999' },
            body: { status: 'ACCEPTED', notes: 'Excellent coding patterns.' },
            user: { id: 'admin-001' }
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        jest.clearAllMocks();

        // Standard Knex Mock setup for chaining
        knex.fn = { now: () => 'mock-date' };
    });

    it('should return 400 if the status is not in validStatuses', async () => {
        req.body.status = 'MALICIOUS_STATUS';

        await updateReviewStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            error: "Invalid status update."
        }));
    });

    it('should update submission and log an audit entry on success', async () => {
        // Setup mock for knex('submissions').where().update()
        const mockUpdate = jest.fn().mockResolvedValue(1);
        const mockWhere = jest.fn().mockReturnValue({ update: mockUpdate });
        
        // Setup mock for knex('audit_logs').insert()
        const mockInsert = jest.fn().mockResolvedValue([1]);

        // Dynamic mock implementation based on table name
        knex.mockImplementation((table) => {
            if (table === 'submissions') return { where: mockWhere };
            if (table === 'audit_logs') return { insert: mockInsert };
        });

        await updateReviewStatus(req, res);

        // Verify Submission Update
        expect(mockWhere).toHaveBeenCalledWith({ id: 'sub-999' });
        expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
            review_status: 'ACCEPTED',
            reviewed_by: 'admin-001'
        }));

        // Verify Audit Log
        expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
            action: 'SUBMISSION_ACCEPTED',
            target_id: 'sub-999'
        }));

        expect(res.json).toHaveBeenCalledWith({ 
            message: 'Submission marked as ACCEPTED' 
        });
    });

    it('should return 500 if the database operation fails', async () => {
        // Force an error on the first call
        knex.mockImplementation(() => {
            throw new Error('Database connection failed');
        });

        const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

        await updateReviewStatus(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ 
            error: "Failed to update review status." 
        });

        consoleSpy.mockRestore();
    });
});