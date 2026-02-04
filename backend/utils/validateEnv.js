const validateEnv = () => {
  const essentials = [
    'PORT',
    'DATABASE_URL',
    'JWT_SECRET',
    'ACCESS_TOKEN_SECRET',
    'REFRESH_TOKEN_SECRET',
    'RESET_TOKEN_SECRET',
    'REDIS_SERVER_HOST'
  ];

  const missing = essentials.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    console.error('❌ FATAL ERROR: Missing essential environment variables:');
    console.error(missing.join(', '));
    // Log the keys that ARE present to help debug
    console.log('Available keys:', Object.keys(process.env).filter(k => !k.startsWith('npm_')));
    process.exit(1);
  }
};

module.exports = validateEnv;