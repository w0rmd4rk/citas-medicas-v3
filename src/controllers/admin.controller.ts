import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { ahora, db, esErrorDuplicado, SELECT_CITA } from '../db';
import { datos } from '../middlewares/validar';
import type { ActualizarCitaDatos, CitaAdminDatos } from '../schemes/cita.scheme';
import type { ActualizarMedicoDatos, CrearMedicoDatos } from '../schemes/medico.scheme';
import { cerrarSesion, cerrarSesionesDeUsuario } from '../utils/sesiones';

interface FilaCita {
  id: string;
  paciente_id: string;
  medico_id: string;
  sintomas: string;
  fecha: string;
  hora: string;
  estado: string;
}

const existePaciente = (id: string) => !!db.prepare('SELECT 1 FROM pacientes WHERE usuario_id = ?').get(id);
const existeMedico = (id: string) => !!db.prepare('SELECT 1 FROM medicos WHERE usuario_id = ?').get(id);
const buscarCita = (id: string) => db.prepare(`${SELECT_CITA} WHERE c.id = ?`).get(id);

const HORARIO_OCUPADO = 'Ese medico ya tiene una cita activa en esa fecha y hora';

/* ------------------------------------------------------------------ */
/* CRUD de citas                                                       */
/* ------------------------------------------------------------------ */

// GET /api/admin/citas
export const listarCitas: RequestHandler = (req, res) => {
  res.json(db.prepare(`${SELECT_CITA} ORDER BY c.fecha DESC, c.hora`).all());
};

// GET /api/admin/citas/:id
export const verCita: RequestHandler = (req, res) => {
  const cita = buscarCita(datos<{ id: string }>(req, 'params').id);
  if (!cita) {
    res.status(404).json({ error: 'Cita no encontrada' });
    return;
  }
  res.json(cita);
};

// POST /api/admin/citas -> el admin agenda a mano (elige fecha y hora)
export const crearCita: RequestHandler = (req, res) => {
  const d = datos<CitaAdminDatos>(req, 'body');
  if (!existePaciente(d.pacienteId)) {
    res.status(404).json({ error: 'Paciente no encontrado' });
    return;
  }
  if (!existeMedico(d.medicoId)) {
    res.status(404).json({ error: 'Medico no encontrado' });
    return;
  }

  const id = randomUUID();
  try {
    db.prepare(
      `INSERT INTO citas (id, paciente_id, medico_id, sintomas, fecha, hora, estado, creado_en)
       VALUES (@id, @pacienteId, @medicoId, @sintomas, @fecha, @hora, @estado, @creado)`
    ).run({ ...d, id, estado: d.estado ?? 'pendiente', creado: ahora() });
  } catch (error) {
    if (esErrorDuplicado(error)) {
      res.status(409).json({ error: HORARIO_OCUPADO });
      return;
    }
    throw error;
  }
  res.status(201).json(buscarCita(id));
};

// PUT /api/admin/citas/:id -> actualiza solo los campos enviados
export const actualizarCita: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  const cambios = datos<ActualizarCitaDatos>(req, 'body');

  const actual = db.prepare('SELECT * FROM citas WHERE id = ?').get(id) as FilaCita | undefined;
  if (!actual) {
    res.status(404).json({ error: 'Cita no encontrada' });
    return;
  }
  // Se revisa todo ANTES de modificar, para no dejar la cita a medias
  if (cambios.pacienteId && !existePaciente(cambios.pacienteId)) {
    res.status(404).json({ error: 'Paciente no encontrado' });
    return;
  }
  if (cambios.medicoId && !existeMedico(cambios.medicoId)) {
    res.status(404).json({ error: 'Medico no encontrado' });
    return;
  }

  // Se mezcla lo actual con lo nuevo y se actualiza con una sentencia fija
  // (las columnas estan escritas en el codigo; los valores van como parametros)
  const nueva = {
    id,
    pacienteId: cambios.pacienteId ?? actual.paciente_id,
    medicoId: cambios.medicoId ?? actual.medico_id,
    sintomas: cambios.sintomas ?? actual.sintomas,
    fecha: cambios.fecha ?? actual.fecha,
    hora: cambios.hora ?? actual.hora,
    estado: cambios.estado ?? actual.estado,
  };
  try {
    db.prepare(
      `UPDATE citas SET paciente_id = @pacienteId, medico_id = @medicoId, sintomas = @sintomas,
              fecha = @fecha, hora = @hora, estado = @estado
       WHERE id = @id`
    ).run(nueva);
  } catch (error) {
    if (esErrorDuplicado(error)) {
      res.status(409).json({ error: HORARIO_OCUPADO });
      return;
    }
    throw error;
  }
  res.json(buscarCita(id));
};

// DELETE /api/admin/citas/:id
export const eliminarCita: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  const cita = buscarCita(id);
  if (!cita) {
    res.status(404).json({ error: 'Cita no encontrada' });
    return;
  }
  db.prepare('DELETE FROM citas WHERE id = ?').run(id);
  res.json({ mensaje: 'Cita eliminada', cita });
};

/* ------------------------------------------------------------------ */
/* Gestion de medicos (nunca se regresa el hash de la contrasena)      */
/* ------------------------------------------------------------------ */

const SELECT_MEDICO = `
  SELECT u.id, u.nombre, u.username, m.especialidad, u.creado_en AS creadoEn
  FROM medicos m JOIN usuarios u ON u.id = m.usuario_id`;

// GET /api/admin/medicos
export const listarMedicos: RequestHandler = (req, res) => {
  res.json(db.prepare(`${SELECT_MEDICO} ORDER BY u.nombre`).all());
};

// GET /api/admin/medicos/:id
export const verMedico: RequestHandler = (req, res) => {
  const medico = db.prepare(`${SELECT_MEDICO} WHERE u.id = ?`).get(datos<{ id: string }>(req, 'params').id);
  if (!medico) {
    res.status(404).json({ error: 'Medico no encontrado' });
    return;
  }
  res.json(medico);
};

// POST /api/admin/medicos
export const crearMedico: RequestHandler = async (req, res, next) => {
  try {
    const { nombre, especialidad, username, password } = datos<CrearMedicoDatos>(req, 'body');
    const id = randomUUID();
    const hash = await bcrypt.hash(password, config.bcryptRondas);
    try {
      db.transaction(() => {
        db.prepare(
          `INSERT INTO usuarios (id, username, password_hash, rol, nombre, creado_en)
           VALUES (?, ?, ?, 'medico', ?, ?)`
        ).run(id, username, hash, nombre, ahora());
        db.prepare('INSERT INTO medicos (usuario_id, especialidad) VALUES (?, ?)').run(id, especialidad);
      })();
    } catch (error) {
      if (esErrorDuplicado(error)) {
        res.status(409).json({ error: 'Ese username ya existe' });
        return;
      }
      throw error;
    }
    res.status(201).json(db.prepare(`${SELECT_MEDICO} WHERE u.id = ?`).get(id));
  } catch (error) {
    next(error);
  }
};

// PUT /api/admin/medicos/:id -> si cambia la contrasena se cierran sus sesiones
export const actualizarMedico: RequestHandler = async (req, res, next) => {
  try {
    const { id } = datos<{ id: string }>(req, 'params');
    const { nombre, especialidad, password } = datos<ActualizarMedicoDatos>(req, 'body');
    if (!existeMedico(id)) {
      res.status(404).json({ error: 'Medico no encontrado' });
      return;
    }
    const hash = password ? await bcrypt.hash(password, config.bcryptRondas) : undefined;

    db.transaction(() => {
      if (nombre) db.prepare('UPDATE usuarios SET nombre = ? WHERE id = ?').run(nombre, id);
      if (especialidad) db.prepare('UPDATE medicos SET especialidad = ? WHERE usuario_id = ?').run(especialidad, id);
      if (hash) {
        db.prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?').run(hash, id);
        cerrarSesionesDeUsuario(id);
      }
    })();

    res.json(db.prepare(`${SELECT_MEDICO} WHERE u.id = ?`).get(id));
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/medicos/:id -> no se permite si tiene citas pendientes
export const eliminarMedico: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  if (!existeMedico(id)) {
    res.status(404).json({ error: 'Medico no encontrado' });
    return;
  }
  const { pendientes } = db
    .prepare("SELECT COUNT(*) AS pendientes FROM citas WHERE medico_id = ? AND estado = 'pendiente'")
    .get(id) as { pendientes: number };
  if (pendientes > 0) {
    res.status(409).json({
      error: `El medico tiene ${pendientes} cita(s) pendiente(s). Reasignalas o cancelalas primero`,
    });
    return;
  }
  // ON DELETE CASCADE borra tambien su fila en medicos, su historial y sus sesiones
  db.prepare("DELETE FROM usuarios WHERE id = ? AND rol = 'medico'").run(id);
  res.json({ mensaje: 'Medico eliminado', id });
};

/* ------------------------------------------------------------------ */
/* Pacientes y sesiones                                                */
/* ------------------------------------------------------------------ */

// GET /api/admin/pacientes
export const listarPacientes: RequestHandler = (req, res) => {
  res.json(
    db
      .prepare(
        `SELECT u.id, u.nombre, u.username, p.nss, p.curp, p.telefono, u.creado_en AS creadoEn
         FROM pacientes p JOIN usuarios u ON u.id = p.usuario_id ORDER BY u.nombre`
      )
      .all()
  );
};

// GET /api/admin/sesiones -> todas las sesiones abiertas del sistema
export const listarSesiones: RequestHandler = (req, res) => {
  res.json(
    db
      .prepare(
        `SELECT s.id, u.username, u.rol, s.creada_en AS creadaEn, s.expira_en AS expiraEn,
                s.ultima_actividad AS ultimaActividad, s.ip, s.user_agent AS userAgent
         FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.cerrada_en IS NULL AND s.expira_en > ?
         ORDER BY s.ultima_actividad DESC`
      )
      .all(ahora())
  );
};

// DELETE /api/admin/sesiones/:id -> expulsa a quien tenga ese token (ej. token robado)
export const revocarSesion: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  if (!cerrarSesion(id)) {
    res.status(404).json({ error: 'Sesion no encontrada o ya cerrada' });
    return;
  }
  res.json({ mensaje: 'Sesion revocada' });
};
