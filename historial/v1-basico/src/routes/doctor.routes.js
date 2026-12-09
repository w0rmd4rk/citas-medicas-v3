const express = require('express');
const router = express.Router();

const { appointments } = require('../data/store');
const { authenticateJWT, authorizeRoles } = require('../middleware/auth');
const { todayStr } = require('../utils/scheduler');

// Todas las rutas de este archivo requieren JWT valido con rol "medico"
router.use(authenticateJWT, authorizeRoles('medico'));

// GET /api/medico/citas?fecha=YYYY-MM-DD  -> citas del dia del medico autenticado
// Si no se manda "fecha" se usa el dia de hoy.
router.get('/citas', (req, res) => {
  const medicoId = req.user.id;
  const fecha = req.query.fecha || todayStr();

  const citas = appointments
    .filter((a) => a.medicoId === medicoId && a.fecha === fecha)
    .sort((a, b) => a.hora.localeCompare(b.hora));

  res.json(citas);
});

// DELETE /api/medico/citas/:id -> el medico libera/termina una cita y la retira de la cola
router.delete('/citas/:id', (req, res) => {
  const medicoId = req.user.id;
  const idx = appointments.findIndex((a) => a.id === req.params.id && a.medicoId === medicoId);

  if (idx === -1) {
    return res.status(404).json({ error: 'Cita no encontrada' });
  }

  const [cita] = appointments.splice(idx, 1);
  res.json({ mensaje: 'Cita liberada y retirada de la cola', cita });
});

module.exports = router;
