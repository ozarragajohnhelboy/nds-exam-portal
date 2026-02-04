const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet'); // 1. Import helmet

const path = require('path');
const dotenv = require('dotenv');

// 1. Determine which file name to use
const envFile = process.env.NODE_ENV === 'production' 
  ? '.env.production' 
  : '.env';

// 2. Load the specific file using an absolute path
const result = dotenv.config({ 
  path: path.resolve(process.cwd(), envFile) 
});

if (result.error) {
  console.error(`❌ Could not load ${envFile}:`, result.error);
} else {
  console.log(`✅ Loaded environment from: ${envFile}`);
}


const validateEnv = require('./utils/validateEnv');

// Run validation BEFORE anything else
validateEnv();


// Initialize Knex
const knex = require('knex')({
  client: 'pg',
  connection: process.env.NODE_ENV.DATABASE_URL,
  pool: {
    min: 2,
    max: 10,
    propagateCreateError: false
  }
});

require('./workers/submissionWorker');

const app = express();
const path = require('path');
const PORT = process.env.NODE_ENV.PORT;

// --- Security Middleware (CSP Fix) ---
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        // Allow scripts from self and Cloudflare
        "script-src": ["'self'", "https://cdnjs.cloudflare.com"],
        // Allow connections to backend, source maps, and workers
        "connect-src": [
          "'self'", 
          "http://localhost:5000", 
          "https://cdnjs.cloudflare.com"
        ],
        // Required for Monaco Web Workers
        "worker-src": ["'self'", "blob:"],
        // Allow Monaco to inject styles and load from CDN
        "style-src": ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
        "img-src": ["'self'", "data:", "https:"],
      },
    },
  })
);

// --- Existing Middleware ---
app.use(cors({
  origin: process.env.NODE_ENV.FRONTEND_URL,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

app.use(express.json());
app.use(cookieParser());

// --- Import Routers ---
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const candidateRoutes = require('./routes/candidate');
const interviewerRoutes = require('./routes/interviewer');
const imageUploadRoutes = require('./routes/upload');

// --- Routes Mounting ---
app.use('/api/auth', authRoutes(knex));
app.use('/api/admin', adminRoutes(knex));
app.use('/api/candidate', candidateRoutes(knex));
app.use('/api/interviewer', interviewerRoutes(knex));
app.use('/api/upload', imageUploadRoutes())


// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  if (res.headersSent) {
    return next(err);
  }
  res.status(500).json({ error: 'Internal Server Error' });
});

// Make the uploads folder publicly accessible
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// --- Server Start ---
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 API Routes mounted: auth, admin, candidates, exams, interviewers`);
});