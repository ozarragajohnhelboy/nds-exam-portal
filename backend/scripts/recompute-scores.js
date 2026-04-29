const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '..', '.env')
});

const knex = require('../config/db');
const { recomputeScores } = require('../services/dataFixService');

async function main() {
  try {
    const result = await recomputeScores(knex);
    console.log(
      `Done. Recomputed ${result.answersRecomputed} answers across ${result.submissionsScanned} submissions.`
    );
  } catch (err) {
    console.error('Recompute failed:', err);
  } finally {
    await knex.destroy();
  }
}

main();

