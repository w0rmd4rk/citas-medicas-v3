/*
 * [IMPLEMENTACION 4] Control de acceso: JWT + sesion en SQLite + rol.
 */
import type { RequestHandler } from 'express';
import type { Rol } from '../schemes/comunes.scheme';
import { buscarSesionActiva, registrarActividad, verificarToken } from '../utils/sesiones';

// 1) ¿Quien eres? Revisa el token y que su sesion siga abierta.
export const autenticar: RequestHandler = (req, res, next) => {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    res.status(401).json({ error: 'Falta el token. Usa la cabecera Authorization: Bearer <token>' });
    return;
  }

  let datosToken;
  try {
    datosToken = verificarToken(token);
  } catch {
    res.status(401).json({ error: 'Token invalido o expirado' });
    return;
  }

  // Aunque la firma sea valida, si la sesion se cerro el token ya no sirve
  const usuario = buscarSesionActiva(datosToken.sid, datosToken.sub);
  if (!usuario) {
    res.status(401).json({ error: 'La sesion fue cerrada o expiro. Inicia sesion de nuevo' });
    return;
  }

  // El rol se toma de la base, no del token (por si cambio despues del login)
  registrarActividad(datosToken.sid);
  req.usuario = { ...usuario, sesionId: datosToken.sid };
  next();
};

// 2) ¿Tienes permiso? Solo deja pasar los roles indicados.
export const permitirRoles =
  (...roles: Rol[]): RequestHandler =>
  (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      res.status(403).json({ error: 'No tienes permiso para esta accion' });
      return;
    }
    next();
  };
