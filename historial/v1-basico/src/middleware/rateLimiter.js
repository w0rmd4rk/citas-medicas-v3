const rateLimit = require('express-rate-limit');

// Limita las solicitudes de citas por IP para evitar abuso/spam del endpoint
// publico (no requiere autenticacion). Ajustable via variables de entorno.
const citasLimiter = rateLimit({
  windowMs: (parseInt(process.env.RATE_LIMIT_WINDOW_MIN || '15', 10)) * 60 * 1000, // 15 min por defecto
  max: parseInt(process.env.RATE_LIMIT_MAX || '5', 10), // 5 solicitudes por ventana por defecto
  standardHeaders: true, // devuelve info de limite en headers RateLimit-*
  legacyHeaders: false,
  message: {
    error: 'Demasiadas solicitudes de citas desde esta IP. Intenta de nuevo mas tarde.',
  },
});

module.exports = { citasLimiter };
