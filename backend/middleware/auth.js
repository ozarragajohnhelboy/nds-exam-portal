const jwt = require('jsonwebtoken');

const authorize = (roles = []) => {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;

    // FIX 1: Use .status(401).json() NOT .sendStatus(401).json()
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // FIX 2: Check for 'null' or 'undefined' strings coming from the frontend
    if (!token || token === 'undefined' || token === 'null') {
      return res.status(401).json({ message: 'Unauthorized: Invalid token format' });
    }

    try {
      const decoded = jwt.verify(token, process.env.NODE_ENV.ACCESS_TOKEN_SECRET);
      
      // FIX 3: Ensure decoded user exists and check roles
      if (!decoded) {
        return res.status(401).json({ message: 'Unauthorized: Token verification failed' });
      }

      if (roles.length && !roles.includes(decoded.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }

      req.user = decoded;
      
      // CRITICAL: next() is ONLY called if all checks pass and NO response has been sent
      next();
    } catch (err) {
      console.error('JWT Verification Error:', err.message);
      
      // Distinguish between expired and invalid for better frontend UX
      const message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
      return res.status(401).json({ message });
    }
  };
};

module.exports = { authorize };