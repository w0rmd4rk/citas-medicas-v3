const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { matchedData } = require('express-validator');

const { doctors, appointments, uuidv4 } = require('../data/store');
const { authenticateJWT, authorizeRoles } = require('../middleware/auth');
const {
  reglasCitaAdmin, reglasActualizarCita, reglasMedico, reglasId,
} = require('../middleware/validators');

// Todas las rutas de este archivo requieren JWT valido con rol "administrador"
router.use(authenticateJWT, authorizeRoles('administrador'));

// [IMPL. 1] Aunque el admin este autenticado, sus datos tambien se filtran:
// un token robado o un error de captura no deben meter datos invalidos.
const datosBody = (req) => matchedData(req, { locations: ['body'] });

/* ---------------------------------------------------------------- */
/* CRUD de citas                                                     */
/* ---------------------------------------------------------------- */

// GET /api/admin/citas -> listar todas las citas
router.get('/citas', (req, res) => {
  res.json(appointments);
});

// GET /api/admin/citas/:id -> ver una cita
router.get('/citas/:id', reglasId, (req, res) => {
  const cita = appointments.find((a) => a.id === req.params.id);
  if (!cita) return res.status(404).json({ error: 'Cita no encontrada' });
  res.json(cita);
});

// POST /api/admin/citas -> crear una cita manualmente
router.post('/citas', reglasCitaAdmin, (req, res) => {
  const { nss, curp, nombre, telefono, sintomas, medicoId, fecha, hora, estado } = datosBody(req);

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

// PUT /api/admin/citas/:id -> actualizar campos de una cita
router.put('/citas/:id', reglasActualizarCita, (req, res) => {
  const cita = appointments.find((a) => a.id === req.params.id);
  if (!cita) return res.status(404).json({ error: 'Cita no encontrada' });

  const cambios = datosBody(req);

  // Se verifica el medico ANTES de modificar nada, para no dejar la cita a medias
  let medico = null;
  if (cambios.medicoId) {
    medico = doctors.find((d) => d.id === cambios.medicoId);
    if (!medico) return res.status(404).json({ error: 'Medico no encontrado' });
  }

  Object.assign(cita, cambios);
  if (medico) cita.medicoNombre = medico.nombre;

  res.json(cita);
});

// DELETE /api/admin/citas/:id -> eliminar una cita
router.delete('/citas/:id', reglasId, (req, res) => {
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
router.post('/medicos', reglasMedico, (req, res) => {
  const { nombre, especialidad, username, password } = datosBody(req);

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
router.delete('/medicos/:id', reglasId, (req, res) => {
  const idx = doctors.findIndex((d) => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medico no encontrado' });

  doctors.splice(idx, 1);
  res.json({ mensaje: 'Medico eliminado' });
});

module.exports = router;
