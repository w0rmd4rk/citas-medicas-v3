const express = require('express');
const router = express.Router();

const { doctors, appointments, uuidv4 } = require('../data/store');
const { assignSlot, todayStr, validarFecha } = require('../utils/scheduler');
const { citasLimiter } = require('../middleware/rateLimiter');

const NSS_REGEX = /^\d{11}$/;
const CURP_REGEX = /^[A-Z0-9]{18}$/i;
const TELEFONO_REGEX = /^\d{10}$/;

// GET /api/pacientes/medicos  -> lista de medicos disponibles para elegir
router.get('/medicos', (req, res) => {
  res.json(doctors.map((d) => ({ id: d.id, nombre: d.nombre, especialidad: d.especialidad })));
});

// POST /api/pacientes/citas -> el paciente solicita una cita
// body: { nss, curp, nombre, telefono, sintomas, medicoId, fecha? }
// "fecha" es opcional en formato YYYY-MM-DD; si no se manda, se agenda para hoy.
// citasLimiter: limita solicitudes por IP para evitar abuso, ya que este
// endpoint no requiere autenticacion.
router.post('/citas', citasLimiter, (req, res) => {
  const { nss, curp, nombre, telefono, sintomas, medicoId, fecha: fechaSolicitada } = req.body || {};

  const errores = [];
  if (!nss || !NSS_REGEX.test(nss)) errores.push('NSS invalido (11 digitos)');
  if (!curp || !CURP_REGEX.test(curp)) errores.push('CURP invalido (18 caracteres)');
  if (!nombre || !nombre.trim()) errores.push('Nombre es requerido');
  if (!telefono || !TELEFONO_REGEX.test(telefono)) errores.push('Telefono invalido (10 digitos)');
  if (!sintomas || !sintomas.trim()) errores.push('Sintomas son requeridos');
  if (!medicoId) errores.push('medicoId es requerido');

  const fecha = fechaSolicitada || todayStr();
  const errorFecha = validarFecha(fecha);
  if (errorFecha) errores.push(errorFecha);

  if (errores.length) {
    return res.status(400).json({ error: 'Datos invalidos', detalles: errores });
  }

  const medico = doctors.find((d) => d.id === medicoId);
  if (!medico) {
    return res.status(404).json({ error: 'Medico no encontrado' });
  }

  const slot = assignSlot(medicoId, fecha);
  if (!slot) {
    return res.status(409).json({ error: `No hay horarios disponibles para este medico el ${fecha}` });
  }

  const cita = {
    id: uuidv4(),
    nss,
    curp: curp.toUpperCase(),
    nombre: nombre.trim(),
    telefono,
    sintomas: sintomas.trim(),
    medicoId,
    medicoNombre: medico.nombre,
    fecha: slot.fecha,
    hora: slot.hora,
    estado: 'pendiente',
    createdAt: new Date().toISOString(),
  };

  appointments.push(cita);

  // Respuesta en JSON con la hora asignada
  res.status(201).json({
    mensaje: 'Cita agendada correctamente',
    citaId: cita.id,
    medico: medico.nombre,
    fecha: cita.fecha,
    hora: cita.hora,
  });
});

module.exports = router;
