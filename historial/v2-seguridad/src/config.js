require('dotenv').config();

const entero = (valor, porDefecto) => {
  const n = parseInt(valor, 10);
  return Number.isNaN(n) ? porDefecto : n;
};

module.exports = {
  port: entero(process.env.PORT, 3000),
  // El servidor solo escucha en la interfaz local: nadie fuera de esta maquina puede conectarse
  host: process.env.HOST || '127.0.0.1',
  jwtSecret: process.env.JWT_SECRET || 'change_this_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30m',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'admin123',
  workStartHour: entero(process.env.WORK_START_HOUR, 9),
  workEndHour: entero(process.env.WORK_END_HOUR, 17),

  // [IMPLEMENTACION 2] Rate limit: 10 peticiones cada 5 minutos por IP (toda la API)
  rateLimitWindowMin: entero(process.env.RATE_LIMIT_WINDOW_MIN, 5),
  rateLimitMax: entero(process.env.RATE_LIMIT_MAX, 10),

  // [IMPLEMENTACION 4] Timeout: 5 segundos de espera maxima
  requestTimeoutMs: entero(process.env.REQUEST_TIMEOUT_MS, 5000),
};
