import type { ErrorRequestHandler, RequestHandler } from 'express';

export const noEncontrado: RequestHandler = (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
};

const MENSAJES: Record<string, string> = {
  'entity.too.large': 'La peticion excede el tamano maximo permitido (10 KB)',
  'entity.parse.failed': 'El cuerpo de la peticion no es un JSON valido',
};

// Manejador central: nunca manda el detalle interno (stack, SQL) al cliente
export const manejadorErrores: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err); // p. ej. el timeout ya respondio
  const status: number = err.status ?? err.statusCode ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: MENSAJES[err.type] ?? (status < 500 ? err.message : 'Error interno del servidor'),
  });
};
