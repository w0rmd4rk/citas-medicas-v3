const express = require('express');
const { matchedData } = require('express-validator');
const router = express.Router();

const { doctors, appointments, uuidv4 } = require('../data/store');
const { assignSlot, todayStr } = require('../utils/scheduler');
const { reglasCitaPaciente } = require('../middleware/validators');

// GET /api/pacientes/medicos  -> lista de medicos disponibles para elegir
router.get('/medicos', (req, res) => {
  res.json(doctors.map((d) => ({ id: d.id, nombre: d.nombre, especialidad: d.especialidad })));
});

// POST /api/pacientes/citas -> el paciente solicita una cita
// body: { nss, curp, nombre, telefono, sintomas, medicoId, fecha? }
// Regla: un paciente (NSS) solo puede tener una cita por medico y por dia -> si no, 409
// reglasCitaPaciente -> [IMPL. 1] filtra cada campo; si algo no cumple responde 400
router.post('/citas', reglasCitaPaciente, (req, res) => {
  // Solo se usan los datos que pasaron la validacion (ya limpios: trim, CURP en mayusculas)
  const { nss, curp, nombre, telefono, sintomas, medicoId, fecha: fechaSolicitada } =
    matchedData(req, { locations: ['body'] });
  const fecha = fechaSolicitada || todayStr();

  const medico = doctors.find((d) => d.id === medicoId);
  if (!medico) {
    return res.status(404).json({ error: 'Medico no encontrado' });
  }

  // Una cita por paciente (NSS), por medico y por dia. Sin esta regla, una sola
  // persona podria ocupar todo el dia de un medico (8 horas < limite de 10 peticiones).
  const duplicada = appointments.find(
    (a) => a.nss === nss && a.medicoId === medicoId && a.fecha === fecha && a.estado !== 'cancelada'
  );
  if (duplicada) {
    return res.status(409).json({
      error: `Este paciente ya tiene una cita con este medico el ${fecha} a las ${duplicada.hora}`,
    });
  }

  const slot = assignSlot(medicoId, fecha);
  if (!slot) {
    return res.status(409).json({ error: `No hay horarios disponibles para este medico el ${fecha}` });
  }

  const cita = {
    id: uuidv4(),
    nss,
    curp,
    nombre,
    telefono,
    sintomas,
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
