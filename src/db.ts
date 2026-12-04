/*
 * [IMPLEMENTACION 5] Base de datos SQLite con better-sqlite3.
 *
 * Proteccion contra SQL injection: TODAS las consultas del proyecto usan
 * sentencias preparadas (db.prepare) con parametros (? o @nombre).
 * Los datos del usuario nunca se pegan dentro del texto SQL, se mandan
 * aparte y SQLite los trata siempre como datos, no como codigo.
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from './config';

fs.mkdirSync(path.dirname(path.resolve(config.dbPath)), { recursive: true });

export const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL'); // mejor rendimiento con lecturas y escrituras a la vez
db.pragma('foreign_keys = ON'); // SQLite NO revisa llaves foraneas si no se activa

export function crearTablas(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id            TEXT PRIMARY KEY,
      username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      rol           TEXT NOT NULL CHECK (rol IN ('paciente', 'medico', 'administrador')),
      nombre        TEXT NOT NULL,
      creado_en     TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS medicos (
      usuario_id   TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      especialidad TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pacientes (
      usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
      nss        TEXT NOT NULL UNIQUE,
      curp       TEXT NOT NULL UNIQUE,
      telefono   TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS citas (
      id          TEXT PRIMARY KEY,
      paciente_id TEXT NOT NULL REFERENCES pacientes(usuario_id) ON DELETE CASCADE,
      medico_id   TEXT NOT NULL REFERENCES medicos(usuario_id) ON DELETE CASCADE,
      sintomas    TEXT NOT NULL,
      fecha       TEXT NOT NULL,
      hora        TEXT NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'atendida', 'cancelada')),
      creado_en   TEXT NOT NULL
    );

    -- Un medico no puede tener dos citas activas a la misma fecha y hora.
    -- Lo garantiza la propia base, aunque lleguen dos peticiones al mismo tiempo.
    CREATE UNIQUE INDEX IF NOT EXISTS ux_citas_horario
      ON citas (medico_id, fecha, hora) WHERE estado <> 'cancelada';

    -- Sesiones: cada login crea una fila. El JWT lleva el id de la sesion (sid);
    -- si la sesion se cierra (logout, admin, cambio de contrasena) el token deja de servir.
    CREATE TABLE IF NOT EXISTS sesiones (
      id               TEXT PRIMARY KEY,
      usuario_id       TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      creada_en        TEXT NOT NULL,
      expira_en        TEXT NOT NULL,
      ultima_actividad TEXT NOT NULL,
      cerrada_en       TEXT,
      ip               TEXT,
      user_agent       TEXT
    );
    CREATE INDEX IF NOT EXISTS ix_sesiones_usuario ON sesiones (usuario_id);
  `);
}

// Consulta base de citas con los nombres de paciente y medico (alias en camelCase)
export const SELECT_CITA = `
  SELECT c.id, c.paciente_id AS pacienteId, up.nombre AS pacienteNombre,
         p.nss, p.curp, p.telefono,
         c.medico_id AS medicoId, um.nombre AS medicoNombre, m.especialidad,
         c.sintomas, c.fecha, c.hora, c.estado, c.creado_en AS creadoEn
  FROM citas c
  JOIN pacientes p  ON p.usuario_id = c.paciente_id
  JOIN usuarios up  ON up.id = c.paciente_id
  JOIN medicos m    ON m.usuario_id = c.medico_id
  JOIN usuarios um  ON um.id = c.medico_id`;

// ¿El error es por violar un UNIQUE? (usuario repetido, horario ocupado, etc.)
export function esErrorDuplicado(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}

export const ahora = (): string => new Date().toISOString();
