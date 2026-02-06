const { runCodeInSandbox } = require('../services/codeRunnerService');

/**
 * Process a single submission by iterating through test cases.
 * Now fully exported and Cloud Run compatible.
 */
async function processSubmission(jobData, jobId) {
    console.log(`🚀 PROCESSING: Submission ${jobId}`);
    const { code, language, testCases } = jobData;
    
    try {
        let passed = 0;
        const details = [];

        if (!testCases || !Array.isArray(testCases)) {
            console.error(`❌ Validation Error: No test cases for Job ${jobId}`);
            return { success: false, error: "No test cases provided" };
        }

        // Loop through test cases
        for (const test of testCases) {
            console.log(`🧪 Running Test: ${test.name || 'Unnamed'}`);

            // Pass the jobId so the runner can manage its own /tmp space
            const run = await runCodeInSandbox(language, code, test.test_command, jobId);

            const actual = String(run.output || '').trim();
            const expected = String(test.expected_output || '').trim();
            
            // A test passes only if the execution was successful AND the output matches
            const isCorrect = run.success && actual === expected;

            if (isCorrect) passed++;

            details.push({
                name: test.name || `Test Case`,
                passed: isCorrect,
                actual: actual,
                expected: expected,
                error: run.error || null,
                isTimeout: run.isTimeout || false
            });
        }

        return {
            success: true,
            passed,
            total: testCases.length,
            details
        };
    } catch (error) {
        console.error(`Critical Execution error on job ${jobId}:`, error);
        // We throw so that the worker route returns a 500, 
        // triggering a Cloud Task retry.
        throw error; 
    }
}

// Ensure the worker route can see this function
module.exports = { processSubmission };