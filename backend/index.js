const path = require('path');
const dotenv = require('dotenv');

// 1. LOAD ENVIRONMENT VARIABLES FIRST
const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env';
dotenv.config({ 
  path: path.resolve(__dirname, envFile) 
});

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');

// 2. VALIDATION
const validateEnv = require('./utils/validateEnv');
validateEnv(); 

// 3. DATABASE INITIALIZATION
// Point to the config subfolder
const knexConfigPath = path.join(__dirname, 'config', 'knexfile.js');
const allConfigs = require(knexConfigPath);

// Select the environment config
const knexConfig = allConfigs[process.env.NODE_ENV || 'development'];

// Initialize Knex
const knex = require('knex')(knexConfig);

// 4. WORKER INITIALIZATION
require('./workers/submissionWorker');

const app = express();
const PORT = process.env.PORT || 5000;

// --- 5. GLOBAL MIDDLEWARE (Must be BEFORE routes) ---

// Essential for fixing "Cannot destructure property 'email' of 'req.body'"
app.use(express.json()); 
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Security Headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "script-src": ["'self'", "https://cdnjs.cloudflare.com"],
        "connect-src": [
          "'self'", 
          "http://localhost:5000", 
          "http://35.247.174.51:5000", 
          "https://cdnjs.cloudflare.com"
        ],
        "worker-src": ["'self'", "blob:"],
        "style-src": ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
        "img-src": ["'self'", "data:", "https:"],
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

app.use('/api/auth', authRoutes(knex));
app.use('/api/admin', adminRoutes(knex));
app.use('/api/candidate', candidateRoutes(knex));
app.use('/api/interviewer', interviewerRoutes(knex));
app.use('/api/upload', imageUploadRoutes());

// Static Files
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// --- 7. ERROR HANDLING (Must be AFTER routes) ---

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
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 API Server is firing on all cylinders!`);
    console.log(`📡 Listening on port: ${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});