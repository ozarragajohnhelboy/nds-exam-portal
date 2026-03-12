const express = require('express');
const router = express.Router();
const { authorize } = require('../middleware/authorize');

module.exports = (knex) => {
  /**
   * 1. QUESTION BANK MANAGEMENT
   */

  // Fetch all questions
  router.get('/questions', authorize(['INTERVIEWER']), async (req, res) => {
    try {
      const questions = await knex('questions').select('*').orderBy('created_at', 'desc');
      res.json(questions);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch questions" });
    }
  });

  // Create new question
  router.post('/questions', authorize(['INTERVIEWER']), async (req, res) => {
    const {
      title,
      content,
      starter_code,
      test_cases,
      difficulty,
      type,
      language,      // Added for CODING
      options,       // Added for MCQ
      correct_answer // Added for IDENTIFICATION
    } = req.body;

    try {
      const [id] = await knex('questions').insert({
        title,
        content,
        starter_code,
        // Ensure JSON fields are stringified if they aren't already
        test_cases: test_cases ? JSON.stringify(test_cases) : null,
        options: options ? JSON.stringify(options) : null,
        correct_answer: correct_answer || null,
        language: language || (type === 'CODING' ? 'javascript' : null),
        difficulty: difficulty || 'MEDIUM',
        type: type || 'CODING',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now()
      }).returning('id');

      res.status(201).json({ id, message: "Question created successfully" });
    } catch (err) {
      console.error("Question Creation Error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Update question
  router.put('/questions/:id', authorize(['INTERVIEWER']), async (req, res) => {
    const { id } = req.params;
    const {
      title,
      content,
      starter_code,
      test_cases,
      difficulty,
      type,
      language,
      options,
      correct_answer
    } = req.body;

    try {
      const updateData = {
        title,
        content,
        starter_code,
        difficulty,
        type,
        language,
        correct_answer,
        updated_at: knex.fn.now()
      };

      // Handle JSON fields: Only stringify if they are present in the payload
      if (test_cases !== undefined) {
        updateData.test_cases = JSON.stringify(test_cases);
      }

      if (options !== undefined) {
        updateData.options = JSON.stringify(options);
      }

      const updatedCount = await knex('questions')
        .where({ id })
        .update(updateData);

      if (updatedCount === 0) {
        return res.status(404).json({ error: "Question not found" });
      }

      res.json({ message: "Question updated successfully" });
    } catch (err) {
      console.error("Update Error:", err);
      res.status(500).json({ error: "Failed to update question: " + err.message });
    }
  });

  // Delete question
  router.delete('/questions/:id', authorize(['INTERVIEWER']), async (req, res) => {
    const { id } = req.params;
    try {
      const inUse = await knex('exam_questions').where({ question_id: id }).first();
      if (inUse) {
        return res.status(400).json({ error: "Cannot delete. This question is part of an exam template." });
      }
      const deletedCount = await knex('questions').where({ id }).del();
      if (deletedCount === 0) return res.status(404).json({ error: "Question not found" });
      res.json({ message: "Question deleted successfully" });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete question" });
    }
  });

  /**
   * 2. EXAM TEMPLATES & ASSIGNMENTS
   */

  router.get('/candidates', authorize(['INTERVIEWER']), async (req, res) => {
    try {
      const candidates = await knex('users')
        .select('id', 'name', 'email')
        .where('role', 'CANDIDATE')
        .orderBy('name', 'asc');
      res.json(candidates);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch candidates" });
    }
  });

  router.get('/exams', authorize(['INTERVIEWER']), async (req, res) => {
    try {
      const exams = await knex('exams')
        .select('exams.*', knex.raw("COALESCE(json_agg(questions.*) FILTER (WHERE questions.id IS NOT NULL), '[]') as questions"))
        .leftJoin('exam_questions', 'exams.id', 'exam_questions.exam_id')
        .leftJoin('questions', 'exam_questions.question_id', 'questions.id')
        .groupBy('exams.id')
        .orderBy('exams.created_at', 'desc');
      res.json(exams);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch exams" });
    }
  });

  router.post('/exams', authorize(['INTERVIEWER']), async (req, res) => {
    const { title, question_ids, duration, description } = req.body;
    try {
      await knex.transaction(async (trx) => {
        const [idObj] = await trx('exams').insert({
          title,
          duration,
          description,
          created_by: req.user.id,
          created_at: knex.fn.now()
        }).returning('id');
        const examId = typeof idObj === 'object' ? idObj.id : idObj;
        const rows = question_ids.map(qId => ({ exam_id: examId, question_id: qId }));
        await trx('exam_questions').insert(rows);
      });
      res.status(201).json({ message: "Exam created successfully" });
    } catch (err) {
      res.status(500).json({ error: "Failed to create exam" });
    }
  });

  router.put('/exams/:id', authorize(['INTERVIEWER']), async (req, res) => {
    const { id } = req.params;
    const { title, question_ids, duration, description } = req.body;

    try {
      await knex.transaction(async (trx) => {
        // 1. Update the main Exam details
        const updatedRows = await trx('exams')
          .where({ id })
          .update({
            title,
            duration,
            description,
            updated_at: knex.fn.now()
          });

        if (updatedRows === 0) {
          throw new Error('EXAM_NOT_FOUND');
        }

        // 2. Clear existing question associations
        await trx('exam_questions').where({ exam_id: id }).del();

        // 3. Insert the new set of question associations
        if (question_ids && question_ids.length > 0) {
          const rows = question_ids.map(qId => ({
            exam_id: id,
            question_id: qId
          }));
          await trx('exam_questions').insert(rows);
        }
      });

      res.json({ message: "Exam updated successfully" });
    } catch (err) {
      console.error("Update Error:", err);

      if (err.message === 'EXAM_NOT_FOUND') {
        return res.status(404).json({ error: "Exam template not found" });
      }

      res.status(500).json({ error: "Failed to update exam" });
    }
  });

  router.post('/assign', authorize(['INTERVIEWER']), async (req, res) => {
    const { candidate_id, exam_id } = req.body;

    try {

      // Insert into exam_assignments instead of submissions
      const [assignment] = await knex('exam_assignments')
        .insert({
          candidate_id,
          exam_id,
          status: 'NOT_STARTED', // Standard status for a fresh assignment
          created_at: knex.fn.now()
        })
        .returning('id'); // Useful if you need to log the ID

      // Fetch details for the frontend confirmation modal
      const assignmentDetails = await knex('exam_assignments as ea')
        .join('exams as e', 'ea.exam_id', 'e.id')
        .join('users as u', 'ea.candidate_id', 'u.id')
        .where('ea.id', assignment.id)
        .select('e.title as exam_title', 'u.name as candidate_name')
        .first();

      // 4. Send back the payload for the React modal
      res.status(201).json({
        message: "Exam assigned successfully",
        exam_title: assignmentDetails.exam_title,
        candidate_name: assignmentDetails.candidate_name
      });

    } catch (err) {
      console.error("Assignment Error:", err);
      res.status(500).json({ error: "Failed to assign exam" });
    }
  });

  /**
   * 3. SUBMISSION REVIEW
   */

  router.get('/submissions', authorize(['INTERVIEWER']), async (req, res) => {
    try {
      const subs = await knex('submissions')
        .leftJoin('users', 'submissions.candidate_id', 'users.id')
        .leftJoin('exams', 'submissions.exam_id', 'exams.id')
        .select(
          'submissions.id',
          'submissions.status',
          'submissions.created_at',
          'submissions.manual_score',
          'submissions.total_questions',
          'users.name as candidate_name',
          'users.email as candidate_email',
          'exams.title as exam_title',
          knex.raw('COALESCE(submissions.score, 0) as score')
        )
        .orderBy('submissions.created_at', 'desc');
      res.json(subs);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  router.get('/submissions/:id', authorize(['INTERVIEWER']), async (req, res) => {
    try {
      const details = await knex('submissions')
        .where('submissions.id', req.params.id)
        .leftJoin('users', 'submissions.candidate_id', 'users.id')
        .leftJoin('exams', 'submissions.exam_id', 'exams.id')
        .select(
          'submissions.*',
          'users.name as candidate_name',
          'exams.title as exam_title',
        )
        .first();

      if (!details) return res.status(404).json({ error: "Not found" });

      const is_active = await knex('exam_assignments')
        .where('candidate_id', details.candidate_id)
        .where('exam_id', details.exam_id)
        .select('is_active')
        .orderBy('updated_at', 'desc')
        .first();

      const answers = await knex('submission_answers')
        .where('submission_id', req.params.id)
        .leftJoin('questions', 'submission_answers.question_id', 'questions.id')
        .select(
          'submission_answers.*',
          'questions.title as question_title',
          'questions.content as question_content',
          'questions.type as question_type',
          'questions.options as question_options',
          'questions.correct_answer as question_correct_answer'
        )
        .orderBy('submission_answers.id', 'asc');

      // Recompute non-coding correctness from answer keys so review UI is always accurate.
      const normalizedAnswers = answers.map((ans) => {
        if (ans.question_type === 'CODING') {
          return ans;
        }

        let recomputed = false;
        const submittedRaw = ans.submitted_code;

        if (ans.question_type === 'MULTIPLE_CHOICE' || ans.question_type === 'MCQ') {
          const options = typeof ans.question_options === 'string'
            ? JSON.parse(ans.question_options || '[]')
            : (ans.question_options || []);

          const correctTexts = options
            .filter(opt => opt.is_correct)
            .map(opt => String(opt.text).trim());

          let submitted = [];
          if (Array.isArray(submittedRaw)) {
            submitted = submittedRaw.map(v => String(v).trim());
          } else if (typeof submittedRaw === 'string') {
            const trimmed = submittedRaw.trim();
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
          } else if (submittedRaw !== null && submittedRaw !== undefined) {
            submitted = [String(submittedRaw).trim()];
          }

          recomputed =
            submitted.length === correctTexts.length &&
            submitted.every(val => correctTexts.includes(val));
        } else {
          // IDENTIFICATION / short-answer
          recomputed =
            String(submittedRaw || '').trim().toLowerCase() ===
            String(ans.question_correct_answer || '').trim().toLowerCase();
        }

        return {
          ...ans,
          is_correct: recomputed
        };
      });

      return res.json({
        ...details,
        submission_answers: normalizedAnswers,
        is_active: is_active || { is_active: false }
      });

    } catch (err) {
      console.error(err); // This prints the error to your terminal
      return res.status(500).json({ error: err.message });
    }
  });

  /**
   * 4. SCORECARD UPDATES
   */

  router.patch('/submissions/:id/status', authorize(['INTERVIEWER']), async (req, res) => {
    const { status, notes } = req.body;
    try {
      await knex('submissions').where({ id: req.params.id }).update({
        review_status: status,
        interviewer_notes: notes,
        reviewed_at: knex.fn.now()
      });
      res.json({ message: "Status updated" });
    } catch (err) {
      res.status(500).json({ error: "Update failed" });
    }
  });

  router.post('/scorecard', authorize(['INTERVIEWER']), async (req, res) => {
    const { submission_id, ratings, comments } = req.body;

    // Validation
    if (!submission_id || !ratings) {
      return res.status(400).json({ error: "Submission ID and ratings are required." });
    }

    try {
      // 1. Fetch Question Types to determine scoring logic
      // We join submission_answers with questions to know what is CODING vs MCQ
      const questionData = await knex('submission_answers as sa')
        .join('questions as q', 'sa.question_id', 'q.id')
        .where('sa.submission_id', submission_id)
        .select('q.id', 'q.type');

      let totalCalculatedPoints = 0;
      const totalQuestions = questionData.length;

      // 2. Calculate points based on question type
      questionData.forEach(q => {
        const userRating = ratings[q.id]; // The value from the UI (star count or boolean)

        if (q.type === 'CODING') {
          // Convert 5-star scale to percentage of 1 point (e.g., 3 stars = 0.6)
          const points = (userRating || 0) / 5;
          totalCalculatedPoints += points;
        } else {
          // MCQ or IDENTIFICATION: strictly 1 point for correct, 0 for incorrect
          // Assumes the UI sends 1/0 or true/false
          totalCalculatedPoints += userRating ? 1 : 0;
        }
      });

      // 3. Update the submission in the database
      const updated = await knex('submissions')
        .where({ id: submission_id })
        .update({
          interviewer_notes: comments,
          manual_ratings: JSON.stringify(ratings), // Store raw stars/booleans for UI display
          manual_score: totalCalculatedPoints.toFixed(2), // The weighted score (e.g., 2.80)
          status: 'REVIEWED',
          updated_at: knex.fn.now()
        });

      if (!updated) {
        return res.status(404).json({ error: "Submission record not found." });
      }

      res.json({
        success: true,
        message: "Scorecard finalized successfully",
        final_score: totalCalculatedPoints.toFixed(2),
        out_of: totalQuestions
      });

    } catch (err) {
      console.error("Scorecard Update Error:", err);
      res.status(500).json({ error: "Internal server error while saving scorecard." });
    }
  });


  return router;
};