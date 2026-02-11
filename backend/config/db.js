const knex = require('knex');
const path = require('path');
const allConfigs = require('./knexfile');

const environment = process.env.NODE_ENV || 'development';
const knexConfig = allConfigs[environment];

if (!knexConfig) {
  throw new Error(`❌ Knex configuration for environment "${environment}" not found.`);
}

const db = knex(knexConfig);

module.exports = db;