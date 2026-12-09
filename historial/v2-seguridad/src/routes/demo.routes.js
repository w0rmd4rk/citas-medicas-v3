const express = require('express');
const { matchedData } = require('express-validator');
const router = express.Router();
const { reglasDemoLenta } = require('../middleware/validators');

/*
 * Ruta SOLO DE PRUEBA para demostrar el timeout (no se carga si NODE_ENV=production).
 * GET /api/prueba/lenta?ms=8000 -> simula una operacion que tarda "ms" milisegundos.
 *   ms menor a 5000  -> responde 200 normal
 *   ms mayor a 5000  -> el middleware de timeout responde 503 a los 5 s
 */
router.get('/lenta', reglasDemoLenta, (req, res) => {
  const { ms = 8000 } = matchedData(req, { locations: ['query'] });
  setTimeout(() => {
    if (res.headersSent) return; // el timeout ya contesto 503; no se responde dos veces
    res.json({ mensaje: `Respondi despues de ${ms} ms` });
  }, ms);
});

module.exports = router;
