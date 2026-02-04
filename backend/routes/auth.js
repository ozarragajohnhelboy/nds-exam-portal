const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { sendResetEmail } = require('../services/emailService');
const { logAction } = require('../utils/logger');

module.exports = (knex) => {
    // --- 1. LOGIN ROUTE ---
    router.post('/login', async (req, res) => {
        try {
            const { email, password } = req.body;

            const user = await knex('users').where({ email }).first();

            // We check password only if user exists to prevent timing attacks
            if (!user || !(await bcrypt.compare(password, user.password))) {
                return res.status(401).json({ error: "Invalid email or password" });
            }

            // check if user is deactivated (Soft Delete check)
            if (user.deleted_at) {
                return res.status(403).json({ error: "Account deactivated. Contact Admin." });
            }

            // Generate Access Token (Short lived)
            const accessToken = jwt.sign(
                { id: user.id, email: user.email, name: user.name, role: user.role },
                process.env.NODE_ENV.ACCESS_TOKEN_SECRET,
                { expiresIn: '15m' }
            );

            // Generate Refresh Token (Long lived)
            const refreshToken = jwt.sign(
                { id: user.id },
                process.env.NODE_ENV.REFRESH_TOKEN_SECRET,
                { expiresIn: '7d' }
            );

            // Set Refresh Token in HttpOnly Cookie
            res.cookie('refreshToken', refreshToken, {
                httpOnly: true,
                // Change 'strict' to 'lax' for local development compatibility
                sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
                secure: process.env.NODE_ENV === 'production',
                maxAge: 7 * 24 * 60 * 60 * 1000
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
            const decoded = jwt.verify(refreshToken, process.env.NODE_ENV.REFRESH_TOKEN_SECRET);
            const user = await knex('users').where({ id: decoded.id }).first();

            if (!user || user.deleted_at) return res.status(403).json({ error: "Invalid session" });

            // 1. Generate new Access Token
            const newAccessToken = jwt.sign(
                { id: user.id, email: user.email, name: user.name, role: user.role },
                process.env.NODE_ENV.ACCESS_TOKEN_SECRET,
                { expiresIn: '15m' }
            );

            // 2. OPTIONAL BUT RECOMMENDED: Refresh Token Rotation
            const newRefreshToken = jwt.sign(
                { id: user.id },
                process.env.NODE_ENV.REFRESH_TOKEN_SECRET,
                { expiresIn: '7d' }
            );

            res.cookie('refreshToken', newRefreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000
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
            sameSite: 'strict'
        });
        return res.json({ message: "Logged out successfully" });
    });

    // --- 4. RESET PASSWORD ---
    router.post('/reset-password', async (req, res) => {
        const { token, password } = req.body;

        try {
            // 1. Verify token
            const decoded = jwt.verify(token, process.env.NODE_ENV.RESET_TOKEN_SECRET);

            // 2. Hash new password
            const hashedPassword = await bcrypt.hash(password, 10);

            // 3. Update DB
            const updated = await knex('users')
                .where({ id: decoded.id })
                .update({
                    password: hashedPassword,
                    updated_at: new Date()
                });

            if (!updated) return res.status(404).json({ error: "User not found." });

            res.json({ message: "Password updated successfully." });

            await logAction(knex, {
                userId: decoded.id,
                action: 'PASSWORD_UPDATE_SUCCESS',
                resource: 'auth',
                req
            });

        } catch (err) {
            res.status(400).json({ error: "Token invalid or expired." });
        }
    });


    // --- 5. FORGOT PASSWORD EMAIL ---
    router.post('/forgot-password', async (req, res) => {
        const { email } = req.body;

        try {
            const user = await knex('users').where({ email }).first();

            // Security best practice: Don't tell the user if the email doesn't exist.
            // But for internal tools, you might want to log it.
            if (user) {
                // Generate a reset token (JWT expiring in 1 hour)
                const resetToken = jwt.sign(
                    { id: user.id },
                    process.env.NODE_ENV.RESET_TOKEN_SECRET,
                    { expiresIn: '1h' }
                );

                // Dispatch the email
                await sendResetEmail(user.email, user.name, resetToken);

                await logAction(knex, {
                    userId: user.id,
                    action: 'PASSWORD_RESET_REQUESTED',
                    resource: 'auth',
                    req
                });
            }

            res.json({ message: "If an account exists, you will recieve a password reset link." });
        } catch (error) {
            console.error('Mailer Error:', error);
            res.status(500).json({ error: "System failed to dispatch recovery email." });
        }
    });

    return router;
};