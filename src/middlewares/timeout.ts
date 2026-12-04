/*
 * Timeout del lado del servidor: si una peticion no se ha respondido en
 * "ms" milisegundos, se contesta 503 y se deja de esperar.
 */
import type { RequestHandler } from 'express';

export const timeout =
  (ms: number): RequestHandler =>
  (req, res, next) => {
    const temporizador = setTimeout(() => {
      if (!res.headersSent) {
        res.status(503).json({
          error: `Tiempo de espera agotado: el servidor no respondio en ${ms / 1000} segundos`,
        });
      }
    }, ms);

    const limpiar = () => clearTimeout(temporizador);
    res.on('finish', limpiar);
    res.on('close', limpiar);
    next();
  };
