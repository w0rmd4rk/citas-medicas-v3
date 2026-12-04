/*
 * CORS: solo se acepta trafico de origenes localhost (igual que la V2).
 *
 * Se permiten:  http(s)://localhost, http(s)://127.0.0.1 y http(s)://[::1]
 *               en cualquier puerto.
 * Se rechaza:   cualquier otro origen, incluido "null" (archivos abiertos con file://)
 *               y trucos como http://localhost.sitio-malo.com (regex anclada con ^ y $).
 */
import type { CorsOptions } from 'cors';
import { config } from '../config';

export const ORIGEN_PERMITIDO = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Sin cabecera Origin no es una pagina de otro sitio (curl, Thunder Client o la
    // misma pagina). Esos clientes se controlan con JWT, rate limit y el bind a 127.0.0.1.
    if (!origin) return callback(null, true);
    if (ORIGEN_PERMITIDO.test(origin)) return callback(null, true);
    // Produccion: lista blanca EXACTA definida en ALLOWED_ORIGINS (nunca comodines)
    if (config.origenesPermitidos.includes(origin)) return callback(null, true);

    const error = new Error('Origen no permitido por CORS') as Error & { status?: number };
    error.status = 403;
    return callback(error);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};
