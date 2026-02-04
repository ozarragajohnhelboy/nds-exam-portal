const requiredEnv = [
    'PORT',
    'DATABASE_URL',
    'JWT_SECRET',
    'ACCESS_TOKEN_SECRET',
    'REFRESH_TOKEN_SECRET',
    'RESET_TOKEN_SECRET',
    'REDIS_SERVER_HOST'
];

function validateEnv() {
    const missing = requiredEnv.filter(key => !process.env.NODE_ENV[key]);

    if (missing.length > 0) {
        console.error('❌ FATAL ERROR: Missing essential environment variables:');
        console.error(missing.join(', '));
        process.exit(1); // Stop the server immediately
    }

    // Check if secrets are too short (Production Security Check)
    if (process.env.NODE_ENV === 'production') {
        const secrets = ['JWT_SECRET', 'ACCESS_TOKEN_SECRET', 'REFRESH_TOKEN_SECRET', 'RESET_TOKEN_SECRET'];
        secrets.forEach(key => {
            if (process.env.NODE_ENV[key].length < 32) {
                console.warn(`⚠️  WARNING: ${key} is too short for production. Use at least 32 characters.`);
            }
        });
    }

    console.log('✅ Environment variables validated.');
}

module.exports = validateEnv;