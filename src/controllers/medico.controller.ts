import type { RequestHandler } from 'express';
import { db, SELECT_CITA } from '../db';
import { datos } from '../middlewares/validar';
import type { ConsultaFechaDatos } from '../schemes/cita.scheme';
import { hoy } from '../utils/fechas';

// GET /api/medico/citas?fecha=AAAA-MM-DD -> citas del dia del medico autenticado
export const citasDelDia: RequestHandler = (req, res) => {
  const fecha = datos<ConsultaFechaDatos>(req, 'query').fecha ?? hoy();
  const citas = db
    .prepare(`${SELECT_CITA} WHERE c.medico_id = ? AND c.fecha = ? AND c.estado <> 'cancelada' ORDER BY c.hora`)
    .all(req.usuario!.id, fecha);
  res.json(citas);
};

// PUT /api/medico/citas/:id/atender -> marca como atendida una cita propia
// (en la V2 se borraba; ahora se conserva para el historial del paciente)
export const atenderCita: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  const cita = db
    .prepare('SELECT estado FROM citas WHERE id = ? AND medico_id = ?')
    .get(id, req.usuario!.id) as { estado: string } | undefined;

  if (!cita) {
    res.status(404).json({ error: 'Cita no encontrada' });
    return;
  }
  if (cita.estado !== 'pendiente') {
    res.status(409).json({ error: `La cita ya esta ${cita.estado}` });
    return;
  }

  db.prepare("UPDATE citas SET estado = 'atendida' WHERE id = ?").run(id);
  res.json({ mensaje: 'Cita marcada como atendida', citaId: id });
};
