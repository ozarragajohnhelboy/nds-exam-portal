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
                .select('sa.*', 'q.test_cases', 'q.language as q_lang');

            let totalPassed = 0;

            // 2. Process each coding answer
            for (const ans of answers) {
                // Only run sandbox for coding questions
                if (ans.submitted_code && ans.test_cases) {
                    const result = await processSubmission({
                        code: ans.submitted_code,
                        language: ans.q_lang || 'javascript',
                        testCases: typeof ans.test_cases === 'string' ? JSON.parse(ans.test_cases) : ans.test_cases
                    }, jobId);

                    if (result.success) {
                        totalPassed += result.passed;
                        // Update specific answer stats
                        await knex('submission_answers')
                            .where({ id: ans.id })
                            .update({
                                execution_stats: JSON.stringify(result.details),
                                is_correct: result.passed === result.total
                            });
                    }
                }
            }

            // 3. Finalize Submission Status
            await knex('submissions')
                .where({ id: jobId })
                .update({
                    status: 'COMPLETED',
                    score: totalPassed, // Simplified logic: update as needed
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
        // jobId is now passed from candidate.js
        const { jobId, code, language, testCases } = req.body;

        try {
            console.log(`[WORKER] Executing Preview for Job: ${jobId}`);

            // 1. Run the code in the sandbox
            const result = await processSubmission({
                code,
                language,
                testCases: typeof testCases === 'string' ? JSON.parse(testCases) : testCases
            }, jobId);

            // 2. UPDATE the job_executions table with the results
            await knex('job_executions')
                .where({ id: jobId })
                .update({
                    status: 'COMPLETED',
                    output: JSON.stringify(result), // Store the test case results
                    updated_at: knex.fn.now()
                });

            // Cloud Tasks expects a 200 to acknowledge success
            res.status(200).send('Job Updated');
        } catch (error) {
            console.error(`[WORKER ERROR] Job ${jobId} failed:`, error);

            // 3. Mark the job as FAILED in the DB so the frontend stops spinning
            if (jobId) {
                await knex('job_executions')
                    .where({ id: jobId })
                    .update({
                        status: 'FAILED',
                        error_message: error.message,
                        updated_at: knex.fn.now()
                    });
            }

            // Return 200 (or 204) because we've handled the error by recording it.
            // Only return 500 if you want Cloud Tasks to try running the code again.
            res.status(200).send('Recorded Failure');
        }
    });

    return router;
};