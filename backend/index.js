const path = require('path');
const dotenv = require('dotenv');

// 1. LOAD ENVIRONMENT VARIABLES
// Cloud Run usually injects these directly, but this keeps local dev working
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
dotenv.config({
  path: path.resolve(__dirname, envFile)
});

const express = require('express');

// Health Check Route
app.get('/api/health', async (req, res) => {
  const healthcheck = {
    status: 'UP',
    uptime: process.uptime(),
    timestamp: Date.now(),
    // Optional: Add a simple DB check if you're using Knex
    db: 'OK'
  };

  try {
    // Quick check to see if DB is responsive
    // await knex.raw('SELECT 1'); 
    res.status(200).send(healthcheck);
  } catch (error) {
    healthcheck.status = 'DOWN';
    healthcheck.db = 'ERROR';
    res.status(503).send(healthcheck);
  }
});


const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');

// 2. VALIDATION
const validateEnv = require('./utils/validateEnv');
validateEnv();

// 3. DATABASE INITIALIZATION (Knex + Postgres)
const knexConfigPath = path.join(__dirname, 'config', 'knexfile.js');
const allConfigs = require(knexConfigPath);
const knexConfig = allConfigs[process.env.NODE_ENV || 'development'];
const knex = require('knex')(knexConfig);

// 4. SERVER CONFIGURATION
const app = express();
// Cloud Run injects PORT environment variable automatically
const PORT = process.env.PORT || 8080;

// --- 5. GLOBAL MIDDLEWARE ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Security Headers (Refactored for Cloud Run URLs)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "https://cdnjs.cloudflare.com"],
        "connect-src": [
          "'self'",
          "http://localhost:8080",
          process.env.BACKEND_URL || "", // Your Cloud Run URL
          "https://cdnjs.cloudflare.com"
        ],
        "worker-src": ["'self'", "blob:"],
        "style-src": ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
        "img-src": ["'self'", "data:", "https://storage.googleapis.com"], // Allow GCS
      },
    },
  })
);

// CORS Configuration
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

// --- 6. ROUTE MOUNTING ---
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const candidateRoutes = require('./routes/candidate');
const interviewerRoutes = require('./routes/interviewer');
const imageUploadRoutes = require('./routes/upload');
// New Worker Route for Cloud Tasks
const workerRoutes = require('./routes/worker');

app.use('/api/auth', authRoutes(knex));
app.use('/api/admin', adminRoutes(knex));
app.use('/api/candidate', candidateRoutes(knex));
app.use('/api/interviewer', interviewerRoutes(knex));
app.use('/api/upload', imageUploadRoutes());
app.use('/api/worker', workerRoutes(knex));

// NOTE: Static uploads via express.static are removed. 
// Use Google Cloud Storage URLs in your frontend.

// --- 7. ERROR HANDLING ---
app.use((err, req, res, next) => {
  console.error('💥 Server Error:', err.stack);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
  });
});

// --- 8. SERVER START ---
// Note: We remove '0.0.0.0' and allow Cloud Run to handle binding
app.listen(PORT, () => {
  console.log(`🚀 API Server active on port: ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});