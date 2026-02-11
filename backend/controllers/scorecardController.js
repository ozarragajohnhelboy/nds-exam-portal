const knex = require('../config/db');

exports.submitScorecard = async (req, res) => {
    const { submission_id, ratings, comments } = req.body;
    const interviewer_id = req.user.id;

    try {
        // Upsert logic: Update if already scored by this interviewer, else insert
        const scorecard = {
            submission_id,
            interviewer_id,
            cleanliness_score: ratings.cleanliness,
            efficiency_score: ratings.efficiency,
            naming_score: ratings.naming,
            logic_score: ratings.logic,
            summary_comments: comments,
            updated_at: knex.fn.now()
        };

        await knex('scorecards')
            .insert(scorecard)
            .onConflict(['submission_id', 'interviewer_id'])
            .merge();

        res.status(200).json({ message: "Scorecard saved." });
    } catch (error) {
        res.status(500).json({ error: "Failed to save scorecard." });
    }
};