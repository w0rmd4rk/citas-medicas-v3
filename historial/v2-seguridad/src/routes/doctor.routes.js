const express = require('express');
const { matchedData } = require('express-validator');
const router = express.Router();

const { appointments } = require('../data/store');
const { authenticateJWT, authorizeRoles } = require('../middleware/auth');
const { todayStr } = require('../utils/scheduler');
const { reglasFechaQuery, reglasId } = require('../middleware/validators');

// Todas las rutas de este archivo requieren JWT valido con rol "medico"
router.use(authenticateJWT, authorizeRoles('medico'));

// GET /api/medico/citas?fecha=YYYY-MM-DD  -> citas del dia del medico autenticado
// [IMPL. 1] la fecha del query se valida; si no se manda se usa hoy.
router.get('/citas', reglasFechaQuery, (req, res) => {
  const medicoId = req.user.id;
  const fecha = matchedData(req, { locations: ['query'] }).fecha || todayStr();

  const citas = appointments
    .filter((a) => a.medicoId === medicoId && a.fecha === fecha)
    .sort((a, b) => a.hora.localeCompare(b.hora));

  res.json(citas);
});

// DELETE /api/medico/citas/:id -> el medico libera/termina una cita y la retira de la cola
// [IMPL. 1] el :id debe ser un UUID valido
router.delete('/citas/:id', reglasId, (req, res) => {
  const medicoId = req.user.id;
  const idx = appointments.findIndex((a) => a.id === req.params.id && a.medicoId === medicoId);

  if (idx === -1) {
    return res.status(404).json({ error: 'Cita no encontrada' });
  }

  const [cita] = appointments.splice(idx, 1);
  res.json({ mensaje: 'Cita liberada y retirada de la cola', cita });
});

module.exports = router;
