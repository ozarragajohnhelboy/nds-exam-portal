/**
 * utils/validateEnv.js
 * Validates that all required environment variables are present and not empty.
 */
const validateEnv = () => {
  const essentials = [
    'PORT',
    'DATABASE_URL',
    'JWT_SECRET',
    'ACCESS_TOKEN_SECRET',
    'REFRESH_TOKEN_SECRET',
    'RESET_TOKEN_SECRET',
    'REDIS_SERVER_HOST',
    'REDIS_SERVER_PORT'
  ];

  const missing = [];

  essentials.forEach((key) => {
    const value = process.env[key];
    
    // Check if key is missing, null, or just whitespace
    if (!value || value.toString().trim() === '') {
      missing.push(key);
    }
  });

  if (missing.length > 0) {
    console.error('❌ FATAL ERROR: Missing or empty essential environment variables:');
    console.error(`👉 MISSING: ${missing.join(', ')}`);
    
    // Show available keys (hiding values) to identify typos in .env.production
    const currentKeys = Object.keys(process.env).filter(k => 
      !k.startsWith('npm_') && !k.startsWith('NODE_')
    );
    console.log('🔎 Available keys in process.env:', currentKeys);
    
    process.exit(1);
  }

  console.log('✅ All essential environment variables validated.');
};

module.exports = validateEnv;