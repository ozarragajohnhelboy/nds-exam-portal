function decodeHtmlEntities(input) {
  if (typeof input !== 'string') return input;

  let output = input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

  output = output.replace(/&amp;/g, '&');
  return output;
}

async function fixEscapedQuestionHtml(knex) {
  const rows = await knex('questions')
    .select('id', 'title', 'content')
    .whereNotNull('content');

  const escapedRows = rows.filter((row) => {
    const content = row.content || '';
    return content.includes('&lt;') || content.includes('&gt;');
  });

  let updatedCount = 0;
  for (const row of escapedRows) {
    const fixed = decodeHtmlEntities(row.content);
    if (fixed !== row.content) {
      await knex('questions')
        .where({ id: row.id })
        .update({
          content: fixed,
          updated_at: knex.fn.now()
        });
      updatedCount += 1;
    }
  }

  return {
    scanned: rows.length,
    matchedEscaped: escapedRows.length,
    updated: updatedCount
  };
}

function toSubmittedArray(originalAnswer) {
  if (Array.isArray(originalAnswer)) {
    return originalAnswer.map(a => String(a).trim());
  }
  if (typeof originalAnswer === 'string') {
    const trimmed = originalAnswer.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed)
          ? parsed.map(v => String(v).trim())
          : [String(parsed).trim()];
      } catch {
        return trimmed ? [trimmed] : [];
      }
    }
    return trimmed ? [trimmed] : [];
  }
  if (originalAnswer !== null && originalAnswer !== undefined) {
    return [String(originalAnswer).trim()];
  }
  return [];
}

async function recomputeScores(knex) {
  const submissions = await knex('submissions')
    .select('id', 'score', 'total_questions')
    .orderBy('created_at', 'asc');

  let answerRowsUpdated = 0;

  for (const sub of submissions) {
    const answers = await knex('submission_answers as sa')
      .join('questions as q', 'sa.question_id', 'q.id')
      .where('sa.submission_id', sub.id)
      .select(
        'sa.id as sa_id',
        'sa.submitted_code',
        'sa.is_correct',
        'q.type',
        'q.options',
        'q.correct_answer'
      );

    for (const row of answers) {
      let isCorrect = false;
      const originalAnswer = row.submitted_code;

      if (row.type === 'MULTIPLE_CHOICE' || row.type === 'MCQ') {
        const options = typeof row.options === 'string'
          ? JSON.parse(row.options || '[]')
          : (row.options || []);

        const correctTexts = options
          .filter(opt => opt.is_correct)
          .map(opt => String(opt.text).trim());

        const submitted = toSubmittedArray(originalAnswer);
        isCorrect =
          submitted.length === correctTexts.length &&
          submitted.every(val => correctTexts.includes(val));
      } else if (row.type === 'CODING') {
        isCorrect = !!row.is_correct;
      } else {
        isCorrect =
          String(originalAnswer || '').trim().toLowerCase() ===
          String(row.correct_answer || '').trim().toLowerCase();
      }

      await knex('submission_answers')
        .where({ id: row.sa_id })
        .update({ is_correct: isCorrect });
      answerRowsUpdated += 1;
    }

    const [{ correct_count }] = await knex('submission_answers')
      .where({ submission_id: sub.id })
      .andWhere({ is_correct: true })
      .count('* as correct_count');

    await knex('submissions')
      .where({ id: sub.id })
      .update({ score: Number(correct_count || 0) });
  }

  return {
    submissionsScanned: submissions.length,
    answersRecomputed: answerRowsUpdated
  };
}

module.exports = {
  fixEscapedQuestionHtml,
  recomputeScores
};

