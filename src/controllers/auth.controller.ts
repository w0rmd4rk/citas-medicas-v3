import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { ahora, db, esErrorDuplicado } from '../db';
import { datos } from '../middlewares/validar';
import type { LoginDatos, RegistroDatos } from '../schemes/auth.scheme';
import type { Rol } from '../schemes/comunes.scheme';
import { cerrarSesion, iniciarSesion } from '../utils/sesiones';

interface FilaUsuario {
  id: string;
  username: string;
  password_hash: string;
  rol: Rol;
  nombre: string;
}

// Hash falso: si el usuario no existe igual se ejecuta bcrypt, asi la respuesta
// tarda lo mismo y no se puede adivinar que usuarios existen midiendo el tiempo.
const HASH_FALSO = bcrypt.hashSync('usuario-que-no-existe', config.bcryptRondas);

// POST /api/auth/registro -> crea la cuenta de un paciente (rol fijo)
export const registro: RequestHandler = async (req, res, next) => {
  try {
    const { nombre, nss, curp, telefono, username, password } = datos<RegistroDatos>(req, 'body');
    const id = randomUUID();
    const hash = await bcrypt.hash(password, config.bcryptRondas);

    try {
      db.transaction(() => {
        db.prepare(
          `INSERT INTO usuarios (id, username, password_hash, rol, nombre, creado_en)
           VALUES (?, ?, ?, 'paciente', ?, ?)`
        ).run(id, username, hash, nombre, ahora());
        db.prepare('INSERT INTO pacientes (usuario_id, nss, curp, telefono) VALUES (?, ?, ?, ?)').run(
          id,
          nss,
          curp,
          telefono
        );
      })();
    } catch (error) {
      if (esErrorDuplicado(error)) {
        res.status(409).json({ error: 'El usuario, NSS o CURP ya estan registrados' });
        return;
      }
      throw error;
    }

    res.status(201).json({ mensaje: 'Cuenta creada. Ya puedes iniciar sesion', usuario: { id, username, nombre } });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/login -> mismo login para paciente, medico y administrador
export const login: RequestHandler = async (req, res, next) => {
  try {
    const { username, password } = datos<LoginDatos>(req, 'body');
    const usuario = db
      .prepare('SELECT id, username, password_hash, rol, nombre FROM usuarios WHERE username = ?')
      .get(username) as FilaUsuario | undefined;

    const valida = await bcrypt.compare(password, usuario?.password_hash ?? HASH_FALSO);
    if (!usuario || !valida) {
      // Mismo mensaje si falla el usuario o la contrasena (no se revela cual)
      res.status(401).json({ error: 'Credenciales invalidas' });
      return;
    }

    const sesion = iniciarSesion(usuario, { ip: req.ip, userAgent: req.get('user-agent') });
    res.json({
      token: sesion.token,
      rol: usuario.rol,
      nombre: usuario.nombre,
      sesionId: sesion.sesionId,
      expiraEn: sesion.expiraEn,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/logout -> cierra la sesion actual; el token deja de servir al momento
export const logout: RequestHandler = (req, res) => {
  cerrarSesion(req.usuario!.sesionId);
  res.json({ mensaje: 'Sesion cerrada' });
};

// GET /api/auth/perfil -> quien soy y datos de mi cuenta
export const perfil: RequestHandler = (req, res) => {
  const { id, rol, username, nombre, sesionId } = req.usuario!;
  let extra: Record<string, unknown> | undefined;
  if (rol === 'paciente') {
    extra = db.prepare('SELECT nss, curp, telefono FROM pacientes WHERE usuario_id = ?').get(id) as typeof extra;
  } else if (rol === 'medico') {
    extra = db.prepare('SELECT especialidad FROM medicos WHERE usuario_id = ?').get(id) as typeof extra;
  }
  res.json({ id, username, nombre, rol, sesionId, ...(extra ?? {}) });
};

// GET /api/auth/sesiones -> mis sesiones abiertas (para detectar accesos raros)
export const misSesiones: RequestHandler = (req, res) => {
  const filas = db
    .prepare(
      `SELECT id, creada_en AS creadaEn, expira_en AS expiraEn,
              ultima_actividad AS ultimaActividad, ip, user_agent AS userAgent
       FROM sesiones
       WHERE usuario_id = ? AND cerrada_en IS NULL AND expira_en > ?
       ORDER BY creada_en DESC`
    )
    .all(req.usuario!.id, ahora()) as { id: string }[];
  res.json(filas.map((s) => ({ ...s, actual: s.id === req.usuario!.sesionId })));
};

// DELETE /api/auth/sesiones/:id -> cerrar una de MIS sesiones (ej. otro dispositivo)
export const cerrarMiSesion: RequestHandler = (req, res) => {
  const { id } = datos<{ id: string }>(req, 'params');
  if (!cerrarSesion(id, req.usuario!.id)) {
    res.status(404).json({ error: 'Sesion no encontrada' });
    return;
  }
  res.json({ mensaje: 'Sesion cerrada' });
};
