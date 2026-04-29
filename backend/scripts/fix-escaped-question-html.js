const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '..', '.env')
});

const knex = require('../config/db');
const { fixEscapedQuestionHtml } = require('../services/dataFixService');

async function main() {
  try {
    const result = await fixEscapedQuestionHtml(knex);
    console.log(
      `Done. Scanned ${result.scanned}, matched ${result.matchedEscaped}, updated ${result.updated} question(s).`
    );
  } catch (error) {
    console.error('HTML cleanup failed:', error);
    process.exitCode = 1;
  } finally {
    await knex.destroy();
  }
}

main();

