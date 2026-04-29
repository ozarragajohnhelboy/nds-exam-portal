const express = require('express');
const router = express.Router();
const { authorize } = require('../middleware/authorize');
const bcrypt = require('bcryptjs');
const { transporter } = require('../services/emailService')
const { recomputeScores, fixEscapedQuestionHtml } = require('../services/dataFixService');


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

      // 2. Check if user already exists (only among non-deleted users)
      const existingActiveUser = await knex('users')
        .where({ email })
        .whereNull('deleted_at')
        .first();
      if (existingActiveUser) {
        return res.status(400).json({ error: "User with this email already exists" });
      }

      // 3. Hash the password
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // 4. If there is a soft-deleted user with this email, "restore" it instead of inserting a new row
      const existingAnyUser = await knex('users').where({ email }).first();
      if (existingAnyUser && existingAnyUser.deleted_at) {
        await knex('users')
          .where({ id: existingAnyUser.id })
          .update({
            name,
            password: hashedPassword,
            role,
            deleted_at: null,
            updated_at: knex.fn.now()
          });

        const restoredUser = await knex('users')
          .where({ id: existingAnyUser.id })
          .first('id', 'name', 'email', 'role');

        return res.status(200).json({
          message: "User restored successfully",
          user: restoredUser
        });
      }

      // 5. Insert into Database as a brand new user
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

  // --- 6. Soft Delete User ---
  router.delete('/users/:id', authorize(['ADMIN']), async (req, res) => {
    try {
      const { id } = req.params;

      // Prevent admins from deleting themselves
      if (id === req.user.id) {
        return res.status(400).json({ error: "You cannot delete your own admin account." });
      }

      const deletedCount = await knex('users')
        .where({ id })
        .del();

      if (deletedCount === 0) {
        return res.status(404).json({ error: "User not found or already deleted." });
      }

      return res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error('Delete User Error:', error.message);
      return res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // --- 7. One-click Data Fixes for legacy records ---
  router.post('/maintenance/run-data-fixes', authorize(['ADMIN']), async (req, res) => {
    try {
      const [htmlResult, scoreResult] = await Promise.all([
        fixEscapedQuestionHtml(knex),
        recomputeScores(knex)
      ]);

      return res.json({
        message: "Data fixes completed successfully",
        html: htmlResult,
        scores: scoreResult
      });
    } catch (error) {
      console.error('Maintenance Data Fix Error:', error.message);
      return res.status(500).json({ error: "Failed to run data fixes" });
    }
  });

  return router;
};