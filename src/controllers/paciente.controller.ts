import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { ahora, db, esErrorDuplicado, SELECT_CITA } from '../db';
import { datos } from '../middlewares/validar';
import type { CitaPacienteDatos } from '../schemes/cita.scheme';
import { hoy } from '../utils/fechas';
import { asignarHorario } from '../utils/horarios';

// GET /api/pacientes/medicos -> medicos disponibles para elegir
export const listarMedicos: RequestHandler = (req, res) => {
  const medicos = db
    .prepare(
      `SELECT u.id, u.nombre, m.especialidad
       FROM medicos m JOIN usuarios u ON u.id = m.usuario_id
       ORDER BY u.nombre`
    )
    .all();
  res.json(medicos);
};

// POST /api/pacientes/citas -> el paciente pide cita; la hora la asigna el sistema.
// Regla: una cita por paciente, por medico y por dia (si no, 409). El admin no tiene esta regla.
export const solicitarCita: RequestHandler = (req, res) => {
  const { medicoId, sintomas, fecha: fechaPedida } = datos<CitaPacienteDatos>(req, 'body');
  const fecha = fechaPedida ?? hoy();

  const medico = db
    .prepare('SELECT u.nombre FROM medicos m JOIN usuarios u ON u.id = m.usuario_id WHERE m.usuario_id = ?')
    .get(medicoId) as { nombre: string } | undefined;
  if (!medico) {
    res.status(404).json({ error: 'Medico no encontrado' });
    return;
  }

  // [V2] Una cita por paciente, por medico y por dia. Sin esta regla, una sola persona
  // podria ocupar todo el dia de un medico (8 horas < limite de 10 peticiones).
  const repetida = db
    .prepare(
      `SELECT hora FROM citas
       WHERE paciente_id = ? AND medico_id = ? AND fecha = ? AND estado <> 'cancelada'`
    )
    .get(req.usuario!.id, medicoId, fecha) as { hora: string } | undefined;
  if (repetida) {
    res.status(409).json({ error: `Ya tienes una cita con este medico el ${fecha} a las ${repetida.hora}` });
    return;
  }

  const hora = asignarHorario(medicoId, fecha);
  if (!hora) {
    res.status(409).json({ error: `No hay horarios disponibles para este medico el ${fecha}` });
    return;
  }

  const id = randomUUID();
  try {
    // El paciente_id sale del token: nadie puede pedir citas a nombre de otro
    db.prepare(
      `INSERT INTO citas (id, paciente_id, medico_id, sintomas, fecha, hora, estado, creado_en)
       VALUES (?, ?, ?, ?, ?, ?, 'pendiente', ?)`
    ).run(id, req.usuario!.id, medicoId, sintomas, fecha, hora, ahora());
  } catch (error) {
    if (esErrorDuplicado(error)) {
      res.status(409).json({ error: 'Ese horario se acaba de ocupar, intenta de nuevo' });
      return;
    }
    throw error;
  }

  res.status(201).json({ mensaje: 'Cita agendada correctamente', citaId: id, medico: medico.nombre, fecha, hora });
};

// GET /api/pacientes/citas -> SOLO las citas del paciente autenticado
export const misCitas: RequestHandler = (req, res) => {
  const citas = db
    .prepare(`${SELECT_CITA} WHERE c.paciente_id = ? ORDER BY c.fecha DESC, c.hora DESC`)
    .all(req.usuario!.id);
  res.json(citas);
};

// PUT /api/pacientes/citas/:id/cancelar -> cancela una cita propia y pendiente
export const cancelarCita: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  const cita = db
    .prepare('SELECT estado FROM citas WHERE id = ? AND paciente_id = ?')
    .get(id, req.usuario!.id) as { estado: string } | undefined;

  // Si la cita es de otro paciente se responde igual que si no existiera
  if (!cita) {
    res.status(404).json({ error: 'Cita no encontrada' });
    return;
  }
  if (cita.estado !== 'pendiente') {
    res.status(409).json({ error: `La cita ya esta ${cita.estado}` });
    return;
  }

  db.prepare("UPDATE citas SET estado = 'cancelada' WHERE id = ?").run(id);
  res.json({ mensaje: 'Cita cancelada', citaId: id });
};
