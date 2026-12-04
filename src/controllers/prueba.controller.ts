import type { RequestHandler } from 'express';
import { datos } from '../middlewares/validar';
import type { LentaDatos } from '../schemes/prueba.scheme';

// GET /api/prueba/lenta?ms=8000 -> simula una ruta lenta para demostrar el timeout
export const rutaLenta: RequestHandler = (req, res) => {
  const { ms } = datos<LentaDatos>(req, 'query');
  setTimeout(() => {
    if (!res.headersSent) res.json({ mensaje: `Respondi despues de ${ms} ms` });
  }, ms);
};
