const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');

const { doctors, appointments, uuidv4 } = require('../data/store');
const { authenticateJWT, authorizeRoles } = require('../middleware/auth');

// Todas las rutas de este archivo requieren JWT valido con rol "administrador"
router.use(authenticateJWT, authorizeRoles('administrador'));

/* ---------------------------------------------------------------- */
/* CRUD de citas                                                     */
/* ---------------------------------------------------------------- */

// GET /api/admin/citas -> listar todas las citas
router.get('/citas', (req, res) => {
  res.json(appointments);
});

// GET /api/admin/citas/:id -> ver una cita
router.get('/citas/:id', (req, res) => {
  const cita = appointments.find((a) => a.id === req.params.id);
  if (!cita) return res.status(404).json({ error: 'Cita no encontrada' });
  res.json(cita);
});

// POST /api/admin/citas -> crear una cita manualmente
router.post('/citas', (req, res) => {
  const { nss, curp, nombre, telefono, sintomas, medicoId, fecha, hora, estado } = req.body || {};

  if (!nss || !curp || !nombre || !telefono || !sintomas || !medicoId || !fecha || !hora) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }

  const medico = doctors.find((d) => d.id === medicoId);
  if (!medico) return res.status(404).json({ error: 'Medico no encontrado' });

  const cita = {
    id: uuidv4(),
    nss,
    curp,
    nombre,
    telefono,
    sintomas,
    medicoId,
    medicoNombre: medico.nombre,
    fecha,
    hora,
    estado: estado || 'pendiente',
    createdAt: new Date().toISOString(),
  };

  appointments.push(cita);
  res.status(201).json(cita);
});

// PUT /api/admin/citas/:id -> actualizar cualquier campo de una cita
router.put('/citas/:id', (req, res) => {
  const cita = appointments.find((a) => a.id === req.params.id);
  if (!cita) return res.status(404).json({ error: 'Cita no encontrada' });

  const campos = ['nss', 'curp', 'nombre', 'telefono', 'sintomas', 'medicoId', 'fecha', 'hora', 'estado'];
  campos.forEach((c) => {
    if (req.body[c] !== undefined) cita[c] = req.body[c];
  });

  if (req.body.medicoId) {
    const medico = doctors.find((d) => d.id === req.body.medicoId);
    if (!medico) return res.status(404).json({ error: 'Medico no encontrado' });
    cita.medicoNombre = medico.nombre;
  }

  res.json(cita);
});

// DELETE /api/admin/citas/:id -> eliminar una cita
router.delete('/citas/:id', (req, res) => {
  const idx = appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Cita no encontrada' });

  const [cita] = appointments.splice(idx, 1);
  res.json({ mensaje: 'Cita eliminada', cita });
});

/* ---------------------------------------------------------------- */
/* Gestion de medicos                                                 */
/* ---------------------------------------------------------------- */

// GET /api/admin/medicos -> listar medicos (sin exponer el hash de password)
router.get('/medicos', (req, res) => {
  res.json(doctors.map(({ passwordHash, ...rest }) => rest));
});

// POST /api/admin/medicos -> agregar un medico al sistema
// body: { nombre, especialidad, username, password }
router.post('/medicos', (req, res) => {
  const { nombre, especialidad, username, password } = req.body || {};

  if (!nombre || !especialidad || !username || !password) {
    return res.status(400).json({ error: 'nombre, especialidad, username y password son requeridos' });
  }
  if (doctors.some((d) => d.username === username)) {
    return res.status(409).json({ error: 'El username ya existe' });
  }

  const medico = {
    id: uuidv4(),
    nombre,
    especialidad,
    username,
    passwordHash: bcrypt.hashSync(password, 10),
  };

  doctors.push(medico);
  const { passwordHash, ...safe } = medico;
  res.status(201).json(safe);
});

// DELETE /api/admin/medicos/:id -> eliminar un medico
router.delete('/medicos/:id', (req, res) => {
  const idx = doctors.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medico no encontrado' });

  doctors.splice(idx, 1);
  res.json({ mensaje: 'Medico eliminado' });
});

module.exports = router;
