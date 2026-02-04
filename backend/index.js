const path = require('path');
const dotenv = require('dotenv');

// 1. IMPROVED: Use __dirname for rock-solid path resolution
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
const result = dotenv.config({ 
  path: path.resolve(__dirname, envFile) 
});

if (result.error) {
  console.error(`❌ Could not load ${envFile}:`, result.error);
} else {
  console.log(`✅ Loaded environment from: ${envFile}`);
}

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');

// 2. VALIDATION
const validateEnv = require('./utils/validateEnv');
validateEnv(); // If this fails here, check the spelling in .env.production!

// 3. IMPROVED: Better to import the config from knexfile for production SSL/Pool support
const knexConfig = require('./knexfile')[process.env.NODE_ENV || 'development'];
const knex = require('knex')(knexConfig);

// 4. WORKER: Ensure it's required AFTER dotenv
require('./workers/submissionWorker');

const app = express();
const PORT = process.env.PORT || 5000;

// 5. HELMET: Add your GCP Public IP to connect-src
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "https://cdnjs.cloudflare.com"],
        "connect-src": [
          "'self'", 
          "http://localhost:5000", 
          "http://35.247.174.51", // Your Public IP
          "https://cdnjs.cloudflare.com"
        ],
        "worker-src": ["'self'", "blob:"],
        "style-src": ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
        "img-src": ["'self'", "data:", "https:"],
      },
    },
  })
);