const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs'); 
const { sendResetEmail } = require('../services/emailService');
const { logAction } = require('../utils/logger');

module.exports = (knex) => {
    // --- 1. LOGIN ROUTE ---
    router.post('/login', async (req, res) => {
        try {
            const { email, password } = req.body;

            const user = await knex('users').where({ email }).first();

            // Verify using bcryptjs (API is identical to bcrypt)
            if (!user || !(await bcrypt.compare(password, user.password))) {
                return res.status(401).json({ error: "Invalid email or password" });
            }

            if (user.deleted_at) {
                return res.status(403).json({ error: "Account deactivated. Contact Admin." });
            }

            const accessToken = jwt.sign(
                { id: user.id, email: user.email, name: user.name, role: user.role },
                process.env.ACCESS_TOKEN_SECRET,
                { expiresIn: '15m' }
            );

            const refreshToken = jwt.sign(
                { id: user.id },
                process.env.REFRESH_TOKEN_SECRET,
                { expiresIn: '7d' }
            );

            // Cloud Run Production Cookie Settings
            res.cookie('refreshToken', refreshToken, {
                httpOnly: true,
                // In production (Cloud Run), Secure must be true
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000,
                path: '/' // Ensure cookie is available for /refresh
            });

            await logAction(knex, {
                userId: user.id,
                action: 'USER_LOGIN_SUCCESS',
                resource: 'auth',
                req
            });

            return res.json({
                accessToken,
                user: { id: user.id, email: user.email, name: user.name, role: user.role }
            });

        } catch (error) {
            console.error('Login Error:', error.message);
            return res.status(500).json({ error: "Internal Server Error" });
        }
    });

    // --- 2. REFRESH TOKEN ROUTE ---
    router.post('/refresh', async (req, res) => {
        const refreshToken = req.cookies.refreshToken;
        if (!refreshToken) return res.status(401).json({ error: "Session expired" });

        try {
            const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
            const user = await knex('users').where({ id: decoded.id }).first();

            if (!user || user.deleted_at) return res.status(403).json({ error: "Invalid session" });

            const newAccessToken = jwt.sign(
                { id: user.id, email: user.email, name: user.name, role: user.role },
                process.env.ACCESS_TOKEN_SECRET,
                { expiresIn: '15m' }
            );

            // Token Rotation: Generate new refresh token
            const newRefreshToken = jwt.sign(
                { id: user.id },
                process.env.REFRESH_TOKEN_SECRET,
                { expiresIn: '7d' }
            );

            res.cookie('refreshToken', newRefreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000,
                path: '/'
            });

            return res.json({ accessToken: newAccessToken });
        } catch (err) {
            return res.status(403).json({ error: "Session invalid" });
        }
    });

    // --- 3. LOGOUT ROUTE ---
    router.post('/logout', (req, res) => {
        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
            path: '/'
        });
        return res.json({ message: "Logged out successfully" });
    });

    // --- 4. RESET PASSWORD ---
    router.post('/reset-password', async (req, res) => {
        const { token, password } = req.body;
        try {
            const decoded = jwt.verify(token, process.env.RESET_TOKEN_SECRET);
            
            // 2. Hash using bcryptjs
            const hashedPassword = await bcrypt.hash(password, 10);

            const updated = await knex('users')
                .where({ id: decoded.id })
                .update({
                    password: hashedPassword,
                    updated_at: knex.fn.now() // Use Knex helper for DB compatibility
                });

            if (!updated) return res.status(404).json({ error: "User not found." });

            await logAction(knex, {
                userId: decoded.id,
                action: 'PASSWORD_UPDATE_SUCCESS',
                resource: 'auth',
                req
            });

            res.json({ message: "Password updated successfully." });
        } catch (err) {
            res.status(400).json({ error: "Token invalid or expired." });
        }
    });

    // --- 5. FORGOT PASSWORD EMAIL ---
    router.post('/forgot-password', async (req, res) => {
        const { email } = req.body;
        try {
            const user = await knex('users').where({ email }).first();

            if (user) {
                const resetToken = jwt.sign(
                    { id: user.id },
                    process.env.RESET_TOKEN_SECRET,
                    { expiresIn: '1h' }
                );

                await sendResetEmail(user.email, user.name, resetToken);

                await logAction(knex, {
                    userId: user.id,
                    action: 'PASSWORD_RESET_REQUESTED',
                    resource: 'auth',
                    req
                });
            }

            // Always return success to prevent email enumeration attacks
            res.json({ message: "If an account exists, you will receive a password reset link." });
        } catch (error) {
            console.error('Mailer Error:', error);
            res.status(500).json({ error: "System failed to dispatch recovery email." });
        }
    });

    return router;
};