/**
 * Create a new user for frontend login.
 * Usage: node scripts/create-user.js <email> <password> <name> [role]
 * Role: CANDIDATE (default) or ADMIN
 * Example: node scripts/create-user.js juan@example.com secret123 "Juan Dela Cruz" CANDIDATE
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const db = require('../config/db');

async function main() {
  const [,, email, password, name, role = 'CANDIDATE'] = process.argv;

  if (!email || !password || !name) {
    console.error('Usage: node scripts/create-user.js <email> <password> <name> [role]');
    console.error('Example: node scripts/create-user.js user@mail.com pass123 "Full Name" CANDIDATE');
    process.exit(1);
  }

  const allowedRoles = ['CANDIDATE', 'ADMIN', 'INTERVIEWER'];
  if (!allowedRoles.includes(role.toUpperCase())) {
    console.error('Role must be one of:', allowedRoles.join(', '));
    process.exit(1);
  }

  try {
    const existing = await db('users').where({ email }).first();
    if (existing) {
      console.error('User with this email already exists:', email);
      process.exit(1);
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [user] = await db('users')
      .insert({
        email,
        password: hashedPassword,
        name,
        role: role.toUpperCase(),
      })
      .returning(['id', 'email', 'name', 'role']);

    console.log('User created successfully:');
    console.log('  Email:', user.email);
    console.log('  Name:', user.name);
    console.log('  Role:', user.role);
    console.log('\nYou can now login at the frontend with this email and password.');
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await db.destroy();
  }
}

main();
