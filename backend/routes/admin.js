const express = require('express');
const router = express.Router();
const { authorize } = require('../middleware/authorize');
const bcrypt = require('bcrypt');
const { cleanQueue, submissionQueue } = require('../services/queueService');
const { transporter } = require('../services/emailService')


module.exports = (knex) => {

  // --- 1. Get All Users ---
  router.get('/users', authorize(['ADMIN']), async (req, res) => {
    try {
      const users = await knex('users').whereNull('deleted_at');
      return res.json(users); // Added return
    } catch (error) {
      console.error('Admin Fetch Error:', error.message);
      return res.status(500).json({ error: "Could not fetch users" }); // Added return
    }
  });

  router.put('/profile', authorize(['ADMIN']), async (req, res) => {
    const { avatar_url, name } = req.body;
    await knex('users')
      .where({ id: req.user.id })
      .update({
        avatar_url,
        name,
        updated_at: knex.fn.now()
      });
    res.json({ message: "Profile updated" });
  });

  // --- 2. Health Check ---
  router.get('/health-check', authorize(['ADMIN']), async (req, res) => {
    const healthStatus = {
      database: 'OFFLINE',
      emailService: 'OFFLINE',
      redis: 'OFFLINE',
      uptime: process.uptime(),
      timestamp: new Date()
    };

    try {
      // 1. Check Database
      await knex.raw('SELECT 1');
      healthStatus.database = 'ONLINE';

      // 2. Check Email Service
      try {
        await transporter.verify();
        healthStatus.emailService = 'ONLINE';
      } catch (mailErr) {
        console.error('Mail Server Offline:', mailErr.message);
        healthStatus.emailService = 'OFFLINE';
      }

      try {
        // 1. Check Redis
        const client = await submissionQueue.client;
        const redisStatus = await client.ping();

        if (redisStatus !== 'PONG') throw new Error('Redis unreachable');
        // 2. Check Docker (Optional: check if the image exists)
        // exec('docker image inspect runner-image', (err) => { ... });

        healthStatus.redis = 'ONLINE'
      } catch (rediserr) {
        console.error('Redis Server Offline:', rediserr.message);
      }

      return res.json(healthStatus); // Added return
    } catch (error) {
      console.error('Health Check Critical Error:', error.message);
      // Return 207 (Multi-Status) to show partial health even if DB fails
      return res.status(207).json(healthStatus); // Added return
    }
  });

  // --- 3. Get System Settings ---
  router.get('/settings', authorize(['ADMIN']), async (req, res) => {
    try {
      const settings = await knex('system_settings').first();
      return res.json(settings || {}); // Added return + fallback to empty object
    } catch (error) {
      console.error('Settings Fetch Error:', error.message);
      return res.status(500).json({ error: "Failed to fetch settings" }); // Added return
    }
  });

  // --- 4. Update System Settings ---
  router.put('/settings', authorize(['ADMIN']), async (req, res) => {
    try {
      // Check if settings record exists first, or use an upsert logic
      const [updated] = await knex('system_settings')
        .where({ id: 1 }) // Assuming a single settings row with ID 1
        .update(req.body)
        .returning('*');

      if (!updated) {
        return res.status(404).json({ error: "Settings record not found" });
      }

      return res.json(updated); // Added return
    } catch (error) {
      console.error('Settings Update Error:', error.message);
      return res.status(500).json({ error: "Failed to update settings" }); // Added return
    }
  });

  // --- 5. Create New User ---
  router.post('/users', authorize(['ADMIN']), async (req, res) => {
    try {
      const { name, email, password, role } = req.body;

      // 1. Basic Validation
      if (!name || !email || !password || !role) {
        return res.status(400).json({ error: "All fields are required" });
      }

      // 2. Check if user already exists
      const existingUser = await knex('users').where({ email }).first();
      if (existingUser) {
        return res.status(400).json({ error: "User with this email already exists" });
      }

      // 3. Hash the password
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // 4. Insert into Database
      const [newUser] = await knex('users')
        .insert({
          name,
          email,
          password: hashedPassword,
          role,
          created_at: new Date(),
          updated_at: new Date()
        })
        .returning(['id', 'name', 'email', 'role']); // Do not return the password

      return res.status(201).json({
        message: "User created successfully",
        user: newUser
      });

    } catch (error) {
      console.error('Create User Error:', error.message);
      return res.status(500).json({ error: "Failed to create user" });
    }
  });

  // --- 6. Drain Redis Queue ---
  router.post('/clear-queue', authorize(['ADMIN']), async (req, res) => {
    try {
      await cleanQueue('completed');
      await cleanQueue('failed');
      await cleanQueue('waiting'); // Careful: this cancels pending exams!

      res.json({ success: true, message: "Queue cleaned successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear queue" });
    }
  });

  return router;
};