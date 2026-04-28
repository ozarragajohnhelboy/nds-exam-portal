const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '..', '.env')
});

const knex = require('../config/db');

function decodeHtmlEntities(input) {
  if (typeof input !== 'string') return input;

  // Decode common entities first
  let output = input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

  // Decode ampersand last to avoid breaking earlier replacements
  output = output.replace(/&amp;/g, '&');

  return output;
}

async function main() {
  try {
    const rows = await knex('questions')
      .select('id', 'title', 'content')
      .whereNotNull('content');

    const escapedRows = rows.filter((row) => {
      const content = row.content || '';
      return content.includes('&lt;') || content.includes('&gt;');
    });

    if (escapedRows.length === 0) {
      console.log('No escaped HTML content found in questions.content');
      return;
    }

    console.log(`Found ${escapedRows.length} question(s) with escaped HTML content.`);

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
        console.log(`Updated: ${row.id} | ${row.title}`);
      }
    }

    console.log(`Done. Updated ${updatedCount} question(s).`);
  } catch (error) {
    console.error('HTML cleanup failed:', error);
    process.exitCode = 1;
  } finally {
    await knex.destroy();
  }
}

main();

