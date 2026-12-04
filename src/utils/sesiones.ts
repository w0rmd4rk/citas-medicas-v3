/*
 * [IMPLEMENTACION 4] JWT + sesiones en SQLite.
 *
 * Por que las dos cosas:
 *   - El JWT por si solo no se puede "apagar": si alguien lo roba, sirve
 *     hasta que expira, aunque el usuario cierre sesion.
 *   - Por eso cada login crea una fila en la tabla "sesiones" y el JWT lleva
 *     su id (sid). En cada peticion se revisan las dos cosas:
 *       1) la firma y la expiracion del JWT, y
 *       2) que la sesion siga abierta en la base.
 *     Asi el logout, el admin o un cambio de contrasena invalidan el token al momento.
 */
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { ahora, db } from '../db';
import type { Rol } from '../schemes/comunes.scheme';

export interface UsuarioSesion {
  id: string;
  username: string;
  rol: Rol;
  nombre: string;
}

interface DatosToken {
  sub: string;
  sid: string;
  rol: Rol;
}

export function iniciarSesion(
  usuario: UsuarioSesion,
  datosCliente: { ip?: string; userAgent?: string }
): { token: string; sesionId: string; expiraEn: string } {
  const sesionId = randomUUID();
  const creada = new Date();
  const expira = new Date(creada.getTime() + config.jwtExpiraMin * 60 * 1000);

  db.transaction(() => {
    db.prepare(
      `INSERT INTO sesiones (id, usuario_id, creada_en, expira_en, ultima_actividad, ip, user_agent)
       VALUES (@id, @usuarioId, @creada, @expira, @creada, @ip, @userAgent)`
    ).run({
      id: sesionId,
      usuarioId: usuario.id,
      creada: creada.toISOString(),
      expira: expira.toISOString(),
      ip: datosCliente.ip ?? null,
      userAgent: (datosCliente.userAgent ?? '').slice(0, 200) || null,
    });

    // Maximo N sesiones abiertas por usuario: se cierran las mas viejas
    db.prepare(
      `UPDATE sesiones SET cerrada_en = @ahora
       WHERE usuario_id = @usuarioId AND cerrada_en IS NULL AND expira_en > @ahora
         AND id NOT IN (
           SELECT id FROM sesiones
           WHERE usuario_id = @usuarioId AND cerrada_en IS NULL AND expira_en > @ahora
           ORDER BY creada_en DESC LIMIT @max
         )`
    ).run({ ahora: ahora(), usuarioId: usuario.id, max: config.maxSesionesPorUsuario });
  })();

  const token = jwt.sign({ sid: sesionId, rol: usuario.rol }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: usuario.id,
    issuer: config.jwtEmisor,
    audience: config.jwtAudiencia,
    expiresIn: config.jwtExpiraMin * 60, // en segundos, igual que la sesion
  });

  return { token, sesionId, expiraEn: expira.toISOString() };
}

// Revisa firma, algoritmo, emisor, audiencia y expiracion. Lanza error si algo falla.
export function verificarToken(token: string): DatosToken {
  const datos = jwt.verify(token, config.jwtSecret, {
    algorithms: ['HS256'], // evita el ataque de cambiar el algoritmo a "none"
    issuer: config.jwtEmisor,
    audience: config.jwtAudiencia,
  });
  if (typeof datos === 'string' || typeof datos.sub !== 'string' || typeof datos.sid !== 'string') {
    throw new Error('Token con formato invalido');
  }
  return { sub: datos.sub, sid: datos.sid, rol: datos.rol as Rol };
}

// Sesion abierta, no expirada y del mismo usuario que dice el token
export function buscarSesionActiva(sesionId: string, usuarioId: string): UsuarioSesion | undefined {
  return db
    .prepare(
      `SELECT u.id, u.username, u.rol, u.nombre
       FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
       WHERE s.id = ? AND s.usuario_id = ? AND s.cerrada_en IS NULL AND s.expira_en > ?`
    )
    .get(sesionId, usuarioId, ahora()) as UsuarioSesion | undefined;
}

export function registrarActividad(sesionId: string): void {
  db.prepare('UPDATE sesiones SET ultima_actividad = ? WHERE id = ?').run(ahora(), sesionId);
}

// Cierra una sesion. Si se pasa usuarioId, solo cierra si la sesion es de ese usuario.
export function cerrarSesion(sesionId: string, usuarioId?: string): boolean {
  const resultado = usuarioId
    ? db
        .prepare(
          'UPDATE sesiones SET cerrada_en = ? WHERE id = ? AND usuario_id = ? AND cerrada_en IS NULL'
        )
        .run(ahora(), sesionId, usuarioId)
    : db
        .prepare('UPDATE sesiones SET cerrada_en = ? WHERE id = ? AND cerrada_en IS NULL')
        .run(ahora(), sesionId);
  return resultado.changes > 0;
}

export function cerrarSesionesDeUsuario(usuarioId: string): number {
  return db
    .prepare('UPDATE sesiones SET cerrada_en = ? WHERE usuario_id = ? AND cerrada_en IS NULL')
    .run(ahora(), usuarioId).changes;
}

// Borra de la base las sesiones expiradas o cerradas hace mas de un dia
export function limpiarSesionesViejas(): number {
  const unDiaAntes = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  return db
    .prepare('DELETE FROM sesiones WHERE expira_en < ? OR cerrada_en < ?')
    .run(unDiaAntes, unDiaAntes).changes;
}
