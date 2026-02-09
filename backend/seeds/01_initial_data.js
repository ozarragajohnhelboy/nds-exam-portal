const bcrypt = require('bcryptjs');

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> } 
 */
exports.seed = async function(knex) {
  // 1. Clear existing data to prevent duplicates (order matters for Foreign Keys!)
  await knex('exam_assignments').del();
  await knex('submissions').del();
  await knex('questions').del();
  await knex('exams').del();
  await knex('users').del();

  const hashedPassword = await bcrypt.hash('password123', 10);

  // 2. Insert Users (Admin and Candidate)
  const [admin, candidate] = await knex('users').insert([
    { 
      email: 'manila.talenthub@ndsdata.com', 
      password: hashedPassword, 
      name: 'Recruitment Admin', 
      role: 'ADMIN' 
    }
  ]).returning('*');

  console.log('✅ Database seeded successfully!');
};