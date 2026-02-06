const express = require('express');
const { processSubmission } = require('../processors/submissionProcessor');

module.exports = (knex) => {
    const router = express.Router();

    router.post('/process', async (req, res) => {
        const { jobId } = req.body;

        if (!jobId) {
            return res.status(400).send('No Job ID provided');
        }

        try {
            // 1. Fetch the submission and associated coding answers
            // We join with questions to get the test_cases for the processor
            const submission = await knex('submissions').where('id', jobId).first();
            
            if (!submission) {
                return res.status(404).send('Job not found');
            }

            const answers = await knex('submission_answers as sa')
                .join('questions as q', 'sa.question_id', 'q.id')
                .where('sa.submission_id', jobId)
                .where('q.type', 'CODING') // Only process coding tasks here
                .select('sa.*', 'q.test_cases', 'q.language as questionLanguage');

            // 2. Mark as processing
            await knex('submissions').where('id', jobId).update({ status: 'PROCESSING' });

            // 3. Process each coding answer
            let totalPassed = submission.score || 0; // Start with MCQ score if already calculated

            for (const answer of answers) {
                const jobData = {
                    code: answer.submitted_code,
                    language: answer.language || answer.questionLanguage,
                    testCases: typeof answer.test_cases === 'string' 
                        ? JSON.parse(answer.test_cases) 
                        : answer.test_cases
                };

                const results = await processSubmission(jobData, `${jobId}_${answer.id}`);

                // 4. Update the specific answer record with test results
                await knex('submission_answers')
                    .where('id', answer.id)
                    .update({
                        is_correct: results.passed === results.total,
                        points_earned: results.passed === results.total ? 1 : 0,
                        execution_stats: JSON.stringify(results.details)
                    });

                if (results.passed === results.total) {
                    totalPassed++;
                }
            }

            // 5. Finalize the master submission record
            await knex('submissions')
                .where('id', jobId)
                .update({
                    score: totalPassed,
                    status: 'COMPLETED',
                    updated_at: knex.fn.now()
                });

            res.status(200).send('Processed successfully');
        } catch (error) {
            console.error(`Worker Error (Job ${jobId}):`, error);
            
            await knex('submissions')
                .where('id', jobId)
                .update({ status: 'FAILED', updated_at: knex.fn.now() });

            // Returning 500 triggers Cloud Task retry mechanism
            res.status(500).send('Processing failed, will retry');
        }
    });

    return router;
};