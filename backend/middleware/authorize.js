const jwt = require('jsonwebtoken');

const authorize = (roles = []) => {
  return (req, res, next) => {
    // 1. Extract Header
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ 
        message: 'Unauthorized: No token provided' 
      });
    }

    const token = authHeader.split(' ')[1];

    // 2. Filter out common frontend bugs (token being literal "null" string)
    if (!token || token === 'undefined' || token === 'null') {
      return res.status(401).json({ 
        message: 'Unauthorized: Malformed token' 
      });
    }

    try {
      // 3. Verify Signature
      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      
      if (!decoded) {
        return res.status(401).json({ 
          message: 'Unauthorized: Token verification failed' 
        });
      }

      // 4. RBAC (Role Based Access Control)
      if (roles.length && !roles.includes(decoded.role)) {
        return res.status(403).json({ 
          message: 'Forbidden: Insufficient permissions' 
        });
      }

      // 5. Attach user to request for use in controllers
      req.user = {
        id: decoded.id,
        email: decoded.email,
        role: decoded.role,
        name: decoded.name
      };
      
      next();
    } catch (err) {
      console.error('JWT Error:', err.message);
      
      // Frontend-friendly error messages
      const message = err.name === 'TokenExpiredError' 
        ? 'Token expired' 
        : 'Invalid token';
        
      return res.status(401).json({ message });
    }
  };
};

module.exports = { authorize };