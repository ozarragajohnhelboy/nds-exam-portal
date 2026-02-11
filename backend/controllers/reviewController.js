const knex = require('../config/db');

exports.updateReviewStatus = async (req, res) => {
    const { submissionId } = req.params;
    const { status, notes } = req.body;
    const reviewerId = req.user.id; // Assuming auth middleware provides this

    const validStatuses = ['ACCEPTED', 'REJECTED', 'NEEDS_REVIEW'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid status update." });
    }

    try {
        await knex('submissions')
            .where({ id: submissionId })
            .update({
                review_status: status,
                interviewer_notes: notes,
                reviewed_at: knex.fn.now(),
                reviewed_by: reviewerId
            });

        // Optional: Log to audit table
        await knex('audit_logs').insert({
            action: `SUBMISSION_${status}`,
            target_id: submissionId,
            user_id: reviewerId,
            details: `Notes: ${notes.substring(0, 50)}...`
        });

        res.json({ message: `Submission marked as ${status}` });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to update review status." });
    }
};