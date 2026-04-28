const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '..', '.env')
});

const knex = require('../config/db');

async function recomputeForSubmission(submissionId) {
  const answers = await knex('submission_answers as sa')
    .join('questions as q', 'sa.question_id', 'q.id')
    .where('sa.submission_id', submissionId)
    .select(
      'sa.id as sa_id',
      'sa.submitted_code',
      'sa.is_correct',
      'q.id as question_id',
      'q.type',
      'q.options',
      'q.correct_answer'
    );

  if (answers.length === 0) return;

  for (const row of answers) {
    let isCorrect = false;
    const type = row.type;
    const originalAnswer = row.submitted_code;

    if (type === 'MULTIPLE_CHOICE' || type === 'MCQ') {
      const options = typeof row.options === 'string'
        ? JSON.parse(row.options || '[]')
        : (row.options || []);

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
      // For backfill, keep whatever is already stored for coding
      isCorrect = !!row.is_correct;
    } else {
      // IDENTIFICATION / short-answer
      isCorrect =
        String(originalAnswer || '')
          .trim()
          .toLowerCase() === String(row.correct_answer || '')
          .trim()
          .toLowerCase();
    }

    await knex('submission_answers')
      .where({ id: row.sa_id })
      .update({
        is_correct: isCorrect
      });
  }

  const [{ correct_count }] = await knex('submission_answers')
    .where({ submission_id: submissionId })
    .andWhere({ is_correct: true })
    .count('* as correct_count');

  await knex('submissions')
    .where({ id: submissionId })
    .update({
      score: Number(correct_count || 0)
    });
}

async function main() {
  try {
    const submissions = await knex('submissions')
      .select('id', 'score', 'total_questions')
      .orderBy('created_at', 'asc');

    console.log(`Found ${submissions.length} submissions. Recomputing scores...`);

    for (const sub of submissions) {
      console.log(`Recomputing submission ${sub.id} (old score=${sub.score}, total=${sub.total_questions})`);
      await recomputeForSubmission(sub.id);
    }

    console.log('Done. You can now refresh the dashboard to see updated auto scores.');
  } catch (err) {
    console.error('Recompute failed:', err);
  } finally {
    await knex.destroy();
  }
}

main();

