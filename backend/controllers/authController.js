const jwt = require('jsonwebtoken');
// const knex = require('../db/knex'); // Ensure knex is imported

const refresh = async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) return res.status(401).json({ message: "No refresh token" });

  try {
    // 1. Verify the refresh token
    const decoded = jwt.verify(refreshToken, process.env.NODE_ENV.REFRESH_TOKEN_SECRET);

    // 2. Check user in Database via Knex
    // .where({ id: decoded.id }).first() returns a single object or undefined
    const user = await knex('users')
      .where({ id: decoded.id })
      .first();

    // Check if user exists and is not soft-deleted (deleted_at is null)
    if (!user || user.deleted_at) {
      return res.status(403).json({ message: "User inactive or not found" });
    }

    // 3. Generate new short-lived Access Token
    const accessToken = jwt.sign(
      { id: user.id, role: user.role },
      process.env.NODE_ENV.ACCESS_TOKEN_SECRET,
      { expiresIn: '15m' }
    );

    res.json({ accessToken });
  } catch (err) {
    // If refresh token is expired or tampered with, clear cookie
    res.clearCookie('refreshToken');
    return res.status(401).json({ message: "Invalid refresh token" });
  }
};

module.exports = {
  refresh,
  // ... other exports
};