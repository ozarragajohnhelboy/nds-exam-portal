const express = require('express');
const router = express.Router();
const { sendSubmissionConfirmation } = require('../services/emailService');
const { submissionQueue } = require('../services/queueService');
const { authorize } = require('../middleware/auth');
const { logAction } = require('../utils/logger');


/**
 * Helper: Validate UUID Format
 */
const isValidUUID = (id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

module.exports = (knex) => {

    // --- 1. Get Assigned Exams (Dashboard) ---
    router.get('/exams', authorize(['CANDIDATE']), async (req, res) => {
        try {
            const assignments = await knex('exam_assignments as ea')
                .join('exams as e', 'ea.exam_id', 'e.id')
                .where('ea.candidate_id', req.user.id)
                .select(
                    'e.id',
                    'e.title',
                    'e.duration as durationMinutes',
                    'ea.status'
                );

            res.json(assignments);
        } catch (error) {
            console.error('Dash Fetch Error:', error);
            res.status(500).json({ error: "Failed to fetch dashboard data" });
        }
    });

    // --- 2. Initialize Exam Session (POST) ---
    router.post('/exams/:id/start', authorize(['CANDIDATE']), async (req, res) => {
        const { id: examId } = req.params;
        const userId = req.user.id;

        if (!isValidUUID(examId)) return res.status(400).json({ error: "Invalid Protocol Format" });

        try {
            const assignment = await knex('exam_assignments')
                .where({ candidate_id: userId, exam_id: examId })
                .first();

            if (!assignment) {
                return res.status(404).json({ error: "Assignment not found." });
            }

            if (assignment.status === 'NOT_STARTED') {
                await knex('exam_assignments')
                    .where({ id: assignment.id })
                    .update({
                        status: 'IN_PROGRESS',
                        started_at: knex.fn.now(),
                        updated_at: knex.fn.now()
                    });
            }

            res.json({ message: "Session initialized" });
        } catch (error) {
            console.error('POST Start Error:', error);
            res.status(500).json({ error: "Internal Initialization Error" });
        }
    });

    // --- 3. Fetch Exam Session Metadata (GET) ---
    router.get('/exams/:id/start', authorize(['CANDIDATE']), async (req, res) => {
        const { id: examId } = req.params;
        const userId = req.user.id;

        if (!isValidUUID(examId)) return res.status(400).json({ error: "Invalid Protocol Format" });

        try {
            const [assignment, exam] = await Promise.all([
                knex('exam_assignments').where({ candidate_id: userId, exam_id: examId }).first(),
                knex('exams').where({ id: examId }).first()
            ]);

            if (!assignment || !exam) {
                return res.status(404).json({ error: "Target module not found." });
            }
            /**
            * We pull the question IDs associated with this specific exam.
                     */
            const questions = await knex('questions')
                .join('exam_questions', 'questions.id', 'exam_questions.question_id')
                .where('exam_questions.exam_id', examId)
                .orderBy('questions.created_at', 'asc')
                .select('questions.id', 'questions.title', 'questions.type');

            res.json({
                userId: userId,
                title: exam.title,
                sessionCode: `NDS-CEX-SES-${examId.split('-')[0].toUpperCase()}`,
                questions,
                duration: (exam.duration || 60) * 60,
                status: assignment.status
            });
        } catch (error) {
            console.error('Session Meta Fetch Error:', error);
            res.status(500).json({ error: "Internal Synchronization Error" });
        }
    });

    // --- 4. Get Specific Question Content (Supports MCQ/ID/Coding) ---
    router.get('/exams/:examId/q/:questionId', authorize(['CANDIDATE']), async (req, res) => {
        const { examId, questionId } = req.params;
        const userId = req.user.id;

        if (!isValidUUID(examId) || !isValidUUID(questionId)) {
            return res.status(400).json({ error: "Invalid ID format" });
        }

        try {
            const assignment = await knex('exam_assignments')
                .where({ candidate_id: userId, exam_id: examId })
                .first();

            if (!assignment) return res.status(403).json({ error: "Access Denied" });

            const question = await knex('questions')
                .innerJoin('exam_questions', 'questions.id', 'exam_questions.question_id')
                .where({
                    'questions.id': questionId,
                    'exam_questions.exam_id': examId
                })
                .select('questions.*') // Ensure we only get columns from the questions table
                .first();

            if (!question) return res.status(404).json({ error: "Question not found" });

            // Prepare Response
            const response = {
                id: question.id,
                title: question.title,
                content: question.content,
                type: question.type,
                starterCode: question.starter_code, // For Coding
                language: question.language
            };

            // Include options if Multiple Choice
            if (question.type === 'MULTIPLE_CHOICE' && question.options) {
                // Parse if stored as string, or send as is if JSONB
                response.options = typeof question.options === 'string'
                    ? JSON.parse(question.options)
                    : question.options;
            }

            res.json(response);
        } catch (error) {
            console.error('Question Fetch Error:', error);
            res.status(500).json({ error: "Failed to retrieve task data" });
        }
    });

    // --- 5. Validate Non-Coding Answers (MCQ & ID) ---
    router.post('/validate-answer', authorize(['CANDIDATE']), async (req, res) => {
        const { questionId, answer } = req.body;

        try {
            const question = await knex('questions').where({ id: questionId }).first();
            if (!question) return res.status(404).json({ error: "Question not found" });

            let isCorrect = false;
            const expectedForInternalLog = "REDACTED";

            if (question.type === 'MULTIPLE_CHOICE' || question.type === 'MCQ') {
                // 1. Parse options
                const options = typeof question.options === 'string'
                    ? JSON.parse(question.options)
                    : question.options;

                // 2. Identify ALL correct option texts
                const correctOptionTexts = options
                    .filter(opt => opt.is_correct === true)
                    .map(opt => String(opt.text).trim());

                // 3. Normalize the submitted answer into an array
                // (Handles if frontend sends ["A", "B"] or just "A")
                const submittedAnswers = Array.isArray(answer)
                    ? answer.map(a => String(a).trim())
                    : (answer ? [String(answer).trim()] : []);

                // STRICT BINARY SCORING (1 or 0)
                // 1. Must have the same number of selections as correct answers
                // 2. Every submitted selection must be in the correct list
                // 3. Submitted list cannot be empty unless the correct list is also empty
                const hasSameCount = submittedAnswers.length === correctOptionTexts.length;
                const allMatch = submittedAnswers.every(val => correctOptionTexts.includes(val));

                isCorrect = hasSameCount && allMatch && (correctOptionTexts.length > 0 || submittedAnswers.length === 0);

            } else {
                // 5. Fallback for IDENTIFICATION
                isCorrect = String(answer).trim().toLowerCase() === String(question.correct_answer).trim().toLowerCase();
            }

            res.json({
                total: 1,
                passed: isCorrect ? 1 : 0,
                details: [{
                    name: (question.type === 'MULTIPLE_CHOICE' || question.type === 'MCQ')
                        ? "Multi-Option Selection Match"
                        : "Final Solution Match",
                    input: "Submitted Answer",
                    expected: expectedForInternalLog,
                    actual: answer,
                    passed: isCorrect
                }],
                status: "completed"
            });
        } catch (error) {
            console.error('Validation Error:', error);
            res.status(500).json({ error: "Validation failed" });
        }
    });

    // --- 6. Final Exam Submission ---
    router.post('/exams/:id/submit', authorize(['CANDIDATE']), async (req, res) => {
        const { id: examId } = req.params;
        const userId = req.user.id;
        const { answers = [] } = req.body;

        try {
            const result = await knex.transaction(async (trx) => {
                // 1. Update assignment status to prevent multiple attempts
                await trx('exam_assignments')
                    .where({ candidate_id: userId, exam_id: examId })
                    .update({
                        status: 'COMPLETED',
                        updated_at: trx.fn.now()
                    });

                // 2. Calculate Final Score (1 point per correct question)
                const finalScore = answers.filter(a => a.is_correct).length;
                const totalQuestions = answers.length;

                // 3. Create the master submission record
                const [submission] = await trx('submissions')
                    .insert({
                        exam_id: examId,
                        candidate_id: userId,
                        status: 'SUBMITTED',
                        score: finalScore,
                        total_questions: totalQuestions,
                        review_status: 'PENDING',
                        created_at: trx.fn.now()
                    })
                    .returning('id');

                const submissionId = submission.id;

                // 4. Record details for every single question
                if (answers && answers.length > 0) {
                    const answerRecords = answers.map(ans => {
                        // Normalize the answer value: 
                        // If it's an array (MCQ), stringify it for storage.
                        const storedAnswer = Array.isArray(ans.answer)
                            ? JSON.stringify(ans.answer)
                            : ans.answer;

                        return {
                            submission_id: submissionId,
                            question_id: ans.question_id,
                            submitted_code: storedAnswer, // Use normalized string
                            is_correct: ans.is_correct,
                            points_earned: ans.is_correct ? 1 : 0,
                            execution_stats: typeof ans.raw === 'object' ? JSON.stringify(ans.raw) : ans.raw
                        };
                    });

                    await trx('submission_answers').insert(answerRecords);
                } else {
                    console.warn(`Submission ${submissionId} received with 0 answers.`);
                }

                // 5. Return summary for the UI
                return trx('submissions as s')
                    .join('users as u', 's.candidate_id', 'u.id')
                    .join('exams as e', 's.exam_id', 'e.id')
                    .where('s.id', submissionId)
                    .select('u.email', 'u.name', 'e.title', 's.score', 's.total_questions')
                    .first();
            });

            res.json({ message: 'Assessment submitted successfully', data: result });
        } catch (err) {
            console.error("Submission Error:", err);
            res.status(500).json({ error: 'Failed to record submission' });
        }
    });

    // --- 7. Emergency Draft Save ---
    router.post('/force-save', authorize(['CANDIDATE']), async (req, res) => {
        const { draft, questionId } = req.body;
        const userId = req.user.id;

        try {
            await knex('submissions')
                .insert({
                    candidate_id: userId,
                    question_id: questionId,
                    answers: JSON.stringify(draft),
                    status: 'DRAFT_SAVED_ON_EXPIRY'
                })
                .onConflict(['candidate_id', 'question_id'])
                .merge({
                    answers: JSON.stringify(draft),
                    status: 'DRAFT_SAVED_ON_EXPIRY',
                    updated_at: knex.fn.now()
                });

            res.sendStatus(200);
        } catch (err) {
            console.error('Force Save Error:', err.message);
            res.status(500).json({ error: "Emergency save failed" });
        }
    });

    // --- 8. Coding Execution via Docker ---
    router.post('/execute', authorize(['CANDIDATE']), async (req, res) => {

        const { code, questionId, language = 'javascript', submission_id = null } = req.body;

        try {
            // 1. Fetch the question record for test cases
            const question = await knex('questions')
                .where({ id: questionId })
                .select('test_cases', 'type')
                .first();

            if (!question || !question.test_cases) {
                return res.status(404).json({ error: "No test cases found for this task." });
            }

            const testCases = typeof question.test_cases === 'string'
                ? JSON.parse(question.test_cases)
                : question.test_cases;

            // 2. Add the job to the Redis Queue
            // We pass all necessary context for the worker to do the heavy lifting
            const job = await submissionQueue.add('execute-code', {
                submission_id: submission_id || `temp_${Date.now()}`, // fallback if no real submission record yet
                code,
                language: language.toLowerCase(),
                testCases,
                questionId
            }, {
                attempts: 2, // Allow one retry if the first one stalls/crashes
                backoff: {
                    type: 'exponential',
                    delay: 5000 // Wait 5 seconds before retrying
                }
            });

            // 3. Respond immediately with the Job ID
            // The frontend can use this ID to check status later
            res.json({
                success: true,
                message: "Code execution queued",
                jobId: job.id
            });

        } catch (error) {
            console.error("Execution Queue Error:", error);
            res.status(500).json({ error: "Failed to queue code for execution." });
        }
    });

    // --- 8.1 Code Execution Status ---
    router.get('/job-status/:id', authorize(['CANDIDATE']), async (req, res) => {
        const jobId = req.params.id;

        try {
            // Retrieve the job from the queue using its ID
            const job = await submissionQueue.getJob(jobId);

            if (!job) {
                return res.status(404).json({ error: "Job not found or expired." });
            }

            const state = await job.getState(); // 'waiting', 'active', 'completed', 'failed'

            // If the job is done, 'job.returnvalue' contains what the worker returned
            if (state === 'completed') {
                return res.json({
                    status: 'completed',
                    results: job.returnvalue
                });
            }

            if (state === 'failed') {
                return res.json({
                    status: 'failed',
                    reason: job.failedReason
                });
            }

            // Still processing (active) or in line (waiting)
            res.json({ status: state });

        } catch (error) {
            console.error("Job Status Error:", error);
            res.status(500).json({ error: "Internal server error while checking job status." });
        }
    });

    // --- 9. Heartbeat ---
    router.post('/exams/:examId/heartbeat', authorize(['CANDIDATE']), async (req, res) => {
        try {
            // Replaced generic 'db' with 'knex' for consistency
            const session = await knex('exam_assignments')
                .where({ exam_id: req.params.examId, candidate_id: req.user.id })
                .first();

            const startTime = new Date(session.started_at).getTime();
            const now = new Date().getTime();

            // Note: duration in assignment is usually stored in minutes, converted to seconds
            const durationSeconds = 3600; // You should pull this from your exam table join
            const elapsedSeconds = Math.floor((now - startTime) / 1000);
            const remainingTime = durationSeconds - elapsedSeconds;

            if (remainingTime <= 0) {
                await knex('exam_assignments')
                    .where({ id: session.id })
                    .update({ status: 'COMPLETED' });
                return res.json({ remainingTime: 0, status: 'expired' });
            }

            res.json({ remainingTime });
        } catch (err) {
            res.status(500).json({ error: "Heartbeat failed" });
        }
    });

    // --- 10. Event Logging ---
    router.post('/exams/:examId/log-event', authorize(['CANDIDATE']), async (req, res) => {
        try {
            const { examId } = req.params;
            const { userId, type, warningCount } = req.body;

            console.log(`[SECURITY] Exam: ${examId} | Event: ${type} | Count: ${warningCount}`);

            await logAction(knex, {
                userId: userId,
                action: type,
                resource: 'exam',
                req
            });

            res.status(200).json({ message: 'Event logged successfully' });
        } catch (error) {
            console.error('Logging failed:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // --- 10. Health Check ---
    router.get('/health-check', authorize(['CANDIDATE']), async (req, res) => {
        try {
            // 1. Check Redis
            const client = await submissionQueue.client;
            const redisStatus = await client.ping();

            res.json({
                database: 'online', // Replace with actual DB check
                redis: redisStatus === 'PONG' ? 'online' : 'offline',
                uptime: process.uptime(),
                timestamp: new Date()
            });
        } catch (err) {
            res.status(503).json({ status: 'down', error: err.message });
        }
    });

    return router;
};