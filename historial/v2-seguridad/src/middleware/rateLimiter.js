const rateLimit = require('express-rate-limit');
const { rateLimitWindowMin, rateLimitMax } = require('../config');

/*
 * [IMPLEMENTACION 2] Limite de peticiones: 10 cada 5 minutos por IP, PAREJO para toda la API.
 *
 * Se monta en server.js sobre "/api", asi que cuenta TODAS las rutas por igual
 * (paciente, login, medico, admin) con un solo contador por IP.
 * Cuentan todas las peticiones, validas o no: no se puede esquivar mandando basura.
 * Al pasar de 10 responde 429 Too Many Requests y la cabecera Retry-After.
 * Los archivos de las paginas (HTML/JS) no cuentan: no son entradas de datos.
 */
const apiLimiter = rateLimit({
  windowMs: rateLimitWindowMin * 60 * 1000, // 5 minutos
  limit: rateLimitMax,                        // 10 peticiones por ventana
  standardHeaders: true,  // cabeceras RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset
  legacyHeaders: false,
  message: {
    error: `Demasiadas peticiones. Maximo ${rateLimitMax} cada ${rateLimitWindowMin} minutos. Intenta mas tarde.`,
  },
});

module.exports = { apiLimiter };
