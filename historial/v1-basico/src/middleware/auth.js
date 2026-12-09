const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');

function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const token = authHeader.split(' ')[1];
  jwt.verify(token, jwtSecret, (err, payload) => {
    if (err) {
      return res.status(403).json({ error: 'Token invalido o expirado' });
    }
    req.user = payload; // { id, role, username, ... }
    next();
  });
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permisos para esta accion' });
    }
    next();
  };
}

module.exports = { authenticateJWT, authorizeRoles };
