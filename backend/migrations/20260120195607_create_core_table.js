exports.up = async function (knex) {
  await knex.schema.raw('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
  return knex.schema
    .createTable('users', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.string('email').unique().notNullable();
      table.string('password').notNullable();
      table.string('name');
      table.string('span').defaultTo('general');
      table.string('role').defaultTo('CANDIDATE');
      table.string('avatar_url');
      table.timestamps(true, true);
      table.timestamp('deleted_at').nullable();
    })
    .createTable('system_settings', (table) => {
      table.increments('id').primary();
      table.boolean('maintenance_mode').defaultTo(false);
      table.jsonb('config').nullable(); // For dynamic settings used in admin.js
      table.timestamps(true, true);
    })
    .createTable('exams', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.string('title').notNullable();
      table.string('category').defaultTo('general');
      table.uuid('created_by').references('id').inTable('users');
      table.integer('duration'); // in minutes
      table.text('description');
      table.timestamps(true, true);
    })
    .createTable('questions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('exam_id').references('id').inTable('exams');
      table.string('title').notNullable();
      table.text('content').notNullable(); // HTML or Markdown instructions
      table.enum('type', ['CODING', 'MULTIPLE_CHOICE', 'IDENTIFICATION']).defaultTo('CODING');
      table.text('starter_code').nullable();
      table.jsonb('test_cases').nullable();
      table.jsonb('options').nullable(); // For Multiple Choice
      table.string('correct_answer').nullable();
      table.integer('points').defaultTo(10);
      table.string('difficulty').defaultTo('medium');
      table.string('language').nullable();
      table.timestamps(true, true);
    })
    .createTable('exam_questions', table => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.uuid('exam_id').notNullable().references('id').inTable('exams').onDelete('CASCADE');
      table.uuid('question_id').notNullable().references('id').inTable('questions').onDelete('CASCADE');
      table.integer('order_priority').defaultTo(0);
      table.timestamps(true, true);
    })
    .createTable('exam_assignments', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.uuid('candidate_id').references('id').inTable('users');
      table.uuid('exam_id').references('id').inTable('exams');
      table.string('status').defaultTo('NOT_STARTED');
      table.timestamp('started_at').nullable();
      table.boolean('is_active').defaultTo(true);
      table.timestamps(true, true);
    })
    .createTable('submissions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.uuid('exam_id').references('id').inTable('exams');
      table.uuid('candidate_id').references('id').inTable('users');
      table.string('status').defaultTo('PENDING');
      table.float('score').defaultTo(0); // Automated score
      table.decimal('manual_score', 5, 2).defaultTo(0); // For totalCalculatedPoints.toFixed(2)
      table.jsonb('manual_ratings').nullable(); // Stores the star ratings/MCQ booleans
      table.text('interviewer_notes').nullable(); // Comments from scorecard
      table.integer('total_questions').defaultTo(0);
      table.timestamp('reviewed_at').nullable();
      table.timestamps(true, true);
    })
    .createTable('submission_answers', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.uuid('submission_id').references('id').inTable('submissions').onDelete('CASCADE');
      table.uuid('question_id').references('id').inTable('questions');
      table.text('submitted_code').nullable(); // The actual code submitted
      table.boolean('is_correct').defaultTo(true);
      table.float('points_earned').defaultTo(0);
      table.jsonb('execution_stats').nullable();
      table.timestamps(true, true);
    })
    .createTable('audit_logs', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
      table.uuid('user_id').unsigned().references('id').inTable('users').onDelete('SET NULL');
      table.string('action').notNullable(); // e.g., 'PASSWORD_RESET_REQUEST', 'LOGIN_SUCCESS'
      table.string('resource').notNullable(); // e.g., 'auth', 'user_management'
      table.jsonb('metadata'); // Stores extra info like IP address or browser
      table.timestamp('created_at').defaultTo(knex.fn.now());
    })
    .createTable('job_executions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('candidate_id').references('id').inTable('users').onDelete('CASCADE');
      table.uuid('question_id').references('id').inTable('questions').onDelete('CASCADE');
      table.string('status').defaultTo('PENDING'); // PENDING, COMPLETED, FAILED
      table.text('output'); // Store stringified JSON results from sandbox
      table.text('error_message');
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('job_executions')
    .dropTableIfExists('audit_logs')
    .dropTableIfExists('submission_answers')
    .dropTableIfExists('submissions')
    .dropTableIfExists('exam_assignments')
    .dropTableIfExists('exam_questions')
    .dropTableIfExists('questions')
    .dropTableIfExists('system_settings')
    .dropTableIfExists('exams')
    .dropTableIfExists('users');
};