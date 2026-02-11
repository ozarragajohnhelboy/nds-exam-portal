const { submitScorecard } = require('../../controllers/scorecardController');
const knex = require('../../config/db'); 
jest.mock('../../config/db');

describe('Scorecard Controller - submitScorecard', () => {
    let req, res;

    beforeEach(() => {
        req = {
            body: {
                submission_id: 'sub-101',
                ratings: {
                    cleanliness: 4,
                    efficiency: 5,
                    naming: 3,
                    logic: 5
                },
                comments: 'Solid implementation of the algorithm.'
            },
            user: { id: 'interviewer-55' }
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        
        knex.fn = { now: () => '2026-02-11T00:00:00Z' };
        jest.clearAllMocks();
    });

    it('should successfully upsert a scorecard', async () => {
        // Setup fluent mock for: knex().insert().onConflict().merge()
        const mockMerge = jest.fn().mockResolvedValue([1]);
        const mockOnConflict = jest.fn().mockReturnValue({ merge: mockMerge });
        const mockInsert = jest.fn().mockReturnValue({ onConflict: mockOnConflict });
        
        knex.mockReturnValue({ insert: mockInsert });

        await submitScorecard(req, res);

        // 1. Check if the correct table was called
        expect(knex).toHaveBeenCalledWith('scorecards');

        // 2. Check if data mapping is correct
        expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
            submission_id: 'sub-101',
            interviewer_id: 'interviewer-55',
            cleanliness_score: 4,
            summary_comments: 'Solid implementation of the algorithm.'
        }));

        // 3. Check if conflict logic is applied to the correct keys
        expect(mockOnConflict).toHaveBeenCalledWith(['submission_id', 'interviewer_id']);

        // 4. Check response
        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith({ message: "Scorecard saved." });
    });

    it('should return 500 if the database query fails', async () => {
        // Simulate a database error at the start of the chain
        knex.mockImplementation(() => {
            throw new Error('Database unreachable');
        });

        await submitScorecard(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ error: "Failed to save scorecard." });
    });

    it('should handle missing rating categories gracefully', async () => {
        // Simulate a partial ratings object
        req.body.ratings = { cleanliness: 2 }; // efficiency, naming, logic missing
        
        const mockMerge = jest.fn().mockResolvedValue([1]);
        const mockOnConflict = jest.fn().mockReturnValue({ merge: mockMerge });
        const mockInsert = jest.fn().mockReturnValue({ onConflict: mockOnConflict });
        knex.mockReturnValue({ insert: mockInsert });

        await submitScorecard(req, res);

        expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
            cleanliness_score: 2,
            efficiency_score: undefined // Knex will usually handle this as NULL
        }));
        expect(res.status).toHaveBeenCalledWith(200);
    });
});