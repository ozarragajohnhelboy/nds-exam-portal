const express = require('express');
const router = express.Router();
const { processSubmission } = require('../processors/submissionProcessor');
// Assume runCodeInSandbox is exported from your service
const { runCodeInSandbox } = require('../services/codeRunnerService');

module.exports = (knex) => {

    /**
     * 1. Asynchronous Grading Worker
     * Triggered by: createCloudTask('grading-queue', '/worker/process', { jobId })
     */
    router.post('/process', async (req, res) => {
        const { jobId } = req.body;

        if (!jobId) {
            return res.status(400).send('No Job ID provided');
        }

        try {
            console.log(`[WORKER] Starting grading for Submission ID: ${jobId}`);

            // 1. Fetch data from DB (submission and test cases)
            const submission = await knex('submissions').where({ id: jobId }).first();
            const answers = await knex('submission_answers as sa')
                .join('questions as q', 'sa.question_id', 'q.id')
                .where('sa.submission_id', jobId)
                .select('sa.*', 'q.test_cases', 'q.language as q_lang', 'q.type as q_type');

            // 2. Process each CODING answer through the sandbox
            for (const ans of answers) {
                if (ans.q_type === 'CODING' && ans.submitted_code && ans.test_cases) {
                    const result = await processSubmission({
                        code: ans.submitted_code,
                        language: ans.q_lang || 'javascript',
                        testCases: typeof ans.test_cases === 'string' ? JSON.parse(ans.test_cases) : ans.test_cases
                    }, jobId);

                    if (result.success) {
                        await knex('submission_answers')
                            .where({ id: ans.id })
                            .update({
                                execution_stats: JSON.stringify(result.details),
                                is_correct: result.passed === result.total,
                                points_earned: result.passed === result.total ? 1 : 0
                            });
                    }
                }
            }

            
            // 3. Recount ALL correct answers (coding + non-coding) for the final score
            const allAnswers = await knex('submission_answers')
                .where({ submission_id: jobId })
                .select('is_correct');

            const totalScore = allAnswers.filter(a => a.is_correct === true).length;

            // 4. Finalize Submission Status
            await knex('submissions')
                .where({ id: jobId })
                .update({
                    status: 'COMPLETED',
                    score: totalScore,
                    updated_at: knex.fn.now()
                });

            console.log(`[WORKER] Completed grading for Submission ID: ${jobId}`);
            res.status(200).send('Grading Complete');
        } catch (error) {
            console.error(`[WORKER ERROR] Grading failed for Job ${jobId}:`, error);
            // Returning 500 tells Cloud Tasks to RETRY the task later
            res.status(500).send('Internal Server Error - Retry queued');
        }
    });

    /**
      * 2. Preview Execution Worker (For "Run Code" button)
      * Now updates PostgreSQL so the candidate can poll the result.
      */
    router.post('/execute-preview', async (req, res) => {
        // 1. Hardened ID extraction
        const rawId = req.body.jobId;
        const jobId = (rawId && typeof rawId === 'object') ? (rawId.id || rawId.jobId) : rawId;

        console.log(`[WORKER] Starting Preview for Job ID: ${jobId}`);

        if (!jobId) {
            return res.status(400).send('No valid Job ID found in payload');
        }

        try {
            const { code, language, testCases } = req.body;

            // 2. Run the sandbox
            // IMPORTANT: Wrap this in a timeout or try/catch specifically
            const result = await processSubmission({
                code,
                language,
                testCases: typeof testCases === 'string' ? JSON.parse(testCases) : testCases
            }, jobId);

            console.log(`[WORKER] Sandbox finished for ${jobId}. Updating DB...`);

            // 3. Update DB
            const rowsAffected = await knex('job_executions')
                .where({ id: jobId })
                .update({
                    status: 'COMPLETED',
                    output: JSON.stringify(result),
                    updated_at: knex.fn.now()
                });

            if (rowsAffected === 0) {
                console.error(`[WORKER ERROR] No row found to update for ID: ${jobId}`);
            }

            res.status(200).send('Success');

        } catch (error) {
            console.error(`[WORKER CRITICAL ERROR] ${jobId}:`, error);

            // fallback: ensure the DB reflects the failure so the frontend stops polling
            await knex('job_executions')
                .where({ id: jobId })
                .update({
                    status: 'FAILED',
                    error_message: error.message,
                    updated_at: knex.fn.now()
                }).catch(e => console.error("Could not even update failure status:", e));

            res.status(200).send('Handled Error');
        }
    });

    return router;
};