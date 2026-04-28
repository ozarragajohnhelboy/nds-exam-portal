const express = require('express');
const router = express.Router();
const { authorize } = require('../middleware/authorize');
const { logAction } = require('../utils/logger');
// New service for Cloud Run asynchronous task handling
const { createCloudTask } = require('../services/cloudTaskService');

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

    // --- 4. Get Specific Question Content ---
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
                .select('questions.*')
                .first();

            if (!question) return res.status(404).json({ error: "Question not found" });

            const response = {
                id: question.id,
                title: question.title,
                content: question.content,
                type: question.type,
                starterCode: question.starter_code,
                language: question.language
            };

            if (question.type === 'MULTIPLE_CHOICE' && question.options) {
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

    // --- 5. Validate Non-Coding Answers (Stateless) ---
    router.post('/validate-answer', authorize(['CANDIDATE']), async (req, res) => {
        const { questionId, answer } = req.body;
        try {
            const question = await knex('questions').where({ id: questionId }).first();
            if (!question) return res.status(404).json({ error: "Question not found" });

            let isCorrect = false;
            if (question.type === 'MULTIPLE_CHOICE' || question.type === 'MCQ') {
                const options = typeof question.options === 'string' ? JSON.parse(question.options) : question.options;
                const correctTexts = options.filter(opt => opt.is_correct).map(opt => String(opt.text).trim());
                const submitted = Array.isArray(answer) ? answer.map(a => String(a).trim()) : (answer ? [String(answer).trim()] : []);

                isCorrect = submitted.length === correctTexts.length && submitted.every(val => correctTexts.includes(val));
            } else {
                isCorrect = String(answer).trim().toLowerCase() === String(question.correct_answer).trim().toLowerCase();
            }

            res.json({ total: 1, passed: isCorrect ? 1 : 0, status: "completed" });
        } catch (error) {
            res.status(500).json({ error: "Validation failed" });
        }
    });

    // --- 6. Final Exam Submission (Cloud Tasks Integration) ---
    router.post('/exams/:id/submit', authorize(['CANDIDATE']), async (req, res) => {
        const { id: examId } = req.params;
        const userId = req.user.id;
        const { answers = [] } = req.body;

        try {
            const result = await knex.transaction(async (trx) => {
                await trx('exam_assignments')
                    .where({ candidate_id: userId, exam_id: examId })
                    .update({ status: 'COMPLETED', updated_at: trx.fn.now() });

                // 1. Load all questions for this exam into a lookup map (by question_id)
                const questions = await trx('questions')
                    .join('exam_questions', 'questions.id', 'exam_questions.question_id')
                    .where('exam_questions.exam_id', examId)
                    .select(
                        'questions.id',
                        'questions.type',
                        'questions.options',
                        'questions.correct_answer'
                    );

                const questionById = {};
                questions.forEach(q => {
                    questionById[q.id] = {
                        type: q.type,
                        options: q.options,
                        correct_answer: q.correct_answer
                    };
                });

                // 2. Recompute correctness per answer based on question metadata
                const evaluatedAnswers = answers.map(rawAns => {
                    const meta = questionById[rawAns.question_id] || {};
                    const type = meta.type;
                    const originalAnswer = rawAns.answer;

                    let isCorrect = false;

                    if (type === 'MULTIPLE_CHOICE' || type === 'MCQ') {
                        const options = typeof meta.options === 'string'
                            ? JSON.parse(meta.options || '[]')
                            : (meta.options || []);

                        const correctTexts = options
                            .filter(opt => opt.is_correct)
                            .map(opt => String(opt.text).trim());

                        let submitted = [];
                        if (Array.isArray(originalAnswer)) {
                            submitted = originalAnswer.map(a => String(a).trim());
                        } else if (typeof originalAnswer === 'string') {
                            const trimmed = originalAnswer.trim();
                            if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
                                try {
                                    const parsed = JSON.parse(trimmed);
                                    submitted = Array.isArray(parsed)
                                        ? parsed.map(v => String(v).trim())
                                        : [String(parsed).trim()];
                                } catch {
                                    submitted = trimmed ? [trimmed] : [];
                                }
                            } else {
                                submitted = trimmed ? [trimmed] : [];
                            }
                        } else if (originalAnswer !== null && originalAnswer !== undefined) {
                            submitted = [String(originalAnswer).trim()];
                        }

                        
                        isCorrect =
                            submitted.length === correctTexts.length &&
                            submitted.every(val => correctTexts.includes(val));
                    } else if (type === 'CODING') {
                        // For coding questions we still rely on execution/worker results,
                        // so we keep whatever flag the frontend passed (if any).
                        isCorrect = !!rawAns.is_correct;
                    } else {
                        // IDENTIFICATION / short-answer: compare to correct_answer
                        isCorrect =
                            String(originalAnswer || '')
                                .trim()
                                .toLowerCase() === String(meta.correct_answer || '')
                                .trim()
                                .toLowerCase();
                    }

                    return {
                        ...rawAns,
                        is_correct: isCorrect
                    };
                });

                const finalScore = evaluatedAnswers.filter(a => a.is_correct).length;

                const [submission] = await trx('submissions').insert({
                    exam_id: examId,
                    candidate_id: userId,
                    score: finalScore,
                    total_questions: answers.length,
                    status: 'PENDING',
                    created_at: trx.fn.now()
                }).returning('id');

                if (evaluatedAnswers.length > 0) {
                    const answerRecords = evaluatedAnswers.map(ans => ({
                        submission_id: submission.id,
                        question_id: ans.question_id,
                        submitted_code: Array.isArray(ans.answer) ? JSON.stringify(ans.answer) : ans.answer,
                        is_correct: ans.is_correct,
                        points_earned: ans.is_correct ? 1 : 0,
                        execution_stats: typeof ans.raw === 'object' ? JSON.stringify(ans.raw) : ans.raw
                    }));

                    await trx('submission_answers').insert(answerRecords);
                    await trx('job_executions')
                        .where({ candidate_id: userId })
                        .del();
                }
                return submission.id;
            });

            // Trigger asynchronous grading via Cloud Tasks
            await createCloudTask('grading-queue', '/api/worker/process', { jobId: result });

            res.json({ message: 'Assessment submitted successfully', submissionId: result });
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
            await knex('exam_drafts')
                .insert({
                    candidate_id: userId,
                    question_id: questionId,
                    answers: JSON.stringify(draft),
                    status: 'DRAFT_SAVED_ON_EXPIRY'
                })
                .onConflict(['candidate_id', 'question_id'])
                .merge({ answers: JSON.stringify(draft), updated_at: knex.fn.now() });
            res.sendStatus(200);
        } catch (err) {
            res.status(500).json({ error: "Emergency save failed" });
        }
    });

    // --- 8. Coding Execution (Sandbox Trigger) ---
    router.post('/execute', authorize(['CANDIDATE']), async (req, res) => {
        const { code, questionId, language = 'javascript' } = req.body;
        const userId = req.user.id;

        try {
            const question = await knex('questions').where({ id: questionId }).first();
            if (!question) return res.status(404).json({ error: "Question not found" });

            // 1. Create record
            const insertResult = await knex('job_executions').insert({
                candidate_id: userId,
                question_id: questionId,
                status: 'PENDING',
                created_at: knex.fn.now()
            }).returning('id');

            const actualJobId = typeof insertResult[0] === 'object'
                ? insertResult[0].id
                : insertResult[0];

            // 2. Trigger Cloud Task with the primitive ID
            await createCloudTask('execution-queue', '/api/worker/execute-preview', {
                jobId: actualJobId,
                code,
                language,
                testCases: question.test_cases
            });

            // 3. Return our internal DB ID for polling
            res.json({ success: true, jobId: actualJobId });
        } catch (error) {
            console.error("Execution Queue Error:", error);
            res.status(500).json({ error: "Failed to queue execution" });
        }
    });

    // --- Stable Job Status Polling (Optimized) ---
    router.get('/job-status/:jobId', authorize(['CANDIDATE']), async (req, res) => {
        // Force no-cache headers
        res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.set('Pragma', 'no-cache');
        res.set('Expires', '0');
        res.set('Surrogate-Control', 'no-store');
        const { jobId } = req.params;

        try {
            const job = await knex('job_executions')
                .where({ id: jobId, candidate_id: req.user.id })
                .first();

            if (!job) {
                return res.status(404).json({ error: "Job record not found" });
            }

            // Parse results safely
            let parsedResults = null;
            if (job.output) {
                try {
                    parsedResults = typeof job.output === 'string' ? JSON.parse(job.output) : job.output;
                } catch (e) {
                    console.error("JSON Parse Error for job output:", jobId);
                    parsedResults = { error: "Malformed test results" };
                }
            }

            res.json({
                status: job.status.toLowerCase(),
                results: parsedResults,
                reason: job.error_message
            });
        } catch (error) {
            console.error("Status check error:", error);
            res.status(500).json({ error: "Status check failed" });
        }
    });

    // --- 9. Heartbeat (Dynamic Duration) ---
    router.post('/exams/:examId/heartbeat', authorize(['CANDIDATE']), async (req, res) => {
        try {
            const session = await knex('exam_assignments as ea')
                .join('exams as e', 'ea.exam_id', 'e.id')
                .where({ 'ea.exam_id': req.params.examId, 'ea.candidate_id': req.user.id })
                .select('ea.started_at', 'ea.id', 'e.duration')
                .first();

            if (!session) return res.status(404).json({ error: "Session not found" });

            const startTime = new Date(session.started_at).getTime();
            const durationSeconds = (session.duration || 60) * 60;
            const elapsedSeconds = Math.floor((new Date().getTime() - startTime) / 1000);
            const remainingTime = Math.max(0, durationSeconds - elapsedSeconds);

            if (remainingTime <= 0) {
                await knex('exam_assignments').where({ id: session.id }).update({ status: 'COMPLETED' });
                return res.json({ remainingTime: 0, status: 'expired' });
            }
            res.json({ remainingTime });
        } catch (err) {
            res.status(500).json({ error: "Heartbeat failed" });
        }
    });

    // --- 10. Event Logging & Health ---
    router.post('/exams/:examId/log-event', authorize(['CANDIDATE']), async (req, res) => {
        try {
            await logAction(knex, {
                userId: req.user.id,
                action: req.body.type,
                resource: 'exam',
                req
            });
            res.status(200).json({ message: 'Event logged' });
        } catch (error) {
            res.status(500).json({ error: 'Logging failed' });
        }
    });

    router.get('/health-check', async (req, res) => {
        res.json({ status: 'online', uptime: process.uptime(), timestamp: new Date() });
    });

    return router;
};