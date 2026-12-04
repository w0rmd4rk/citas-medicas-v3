/*
 * Rate limit parejo para toda la API: un solo contador por IP para todas
 * las rutas de /api (paciente, login, medico y admin).
 * Cuentan todas las peticiones, validas o no. Al pasar el limite -> 429.
 */
import rateLimit from 'express-rate-limit';
import { config } from '../config';

export const limitadorGlobal = rateLimit({
  windowMs: config.rateLimitVentanaMin * 60 * 1000,
  limit: config.rateLimitMax,
  standardHeaders: 'draft-6', // manda RateLimit-Limit, RateLimit-Remaining y Retry-After
  legacyHeaders: false,
  message: {
    error: `Demasiadas peticiones. Maximo ${config.rateLimitMax} cada ${config.rateLimitVentanaMin} minutos. Intenta mas tarde.`,
  },
});
