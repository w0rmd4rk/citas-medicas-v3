import { Router } from 'express';
import {
  actualizarCita,
  actualizarMedico,
  crearCita,
  crearMedico,
  eliminarCita,
  eliminarMedico,
  listarCitas,
  listarMedicos,
  listarPacientes,
  listarSesiones,
  revocarSesion,
  verCita,
  verMedico,
} from '../controllers/admin.controller';
import { autenticar, permitirRoles } from '../middlewares/auth';
import { validar } from '../middlewares/validar';
import { actualizarCitaSchema, citaAdminSchema } from '../schemes/cita.scheme';
import { idParams } from '../schemes/comunes.scheme';
import { actualizarMedicoSchema, crearMedicoSchema } from '../schemes/medico.scheme';

const router = Router();

// Todas las rutas de este archivo: token valido + sesion abierta + rol administrador.
// Aunque sea admin, sus datos tambien pasan por Zod: un token robado o un error
// de captura no deben meter datos invalidos a la base.
router.use(autenticar, permitirRoles('administrador'));

// CRUD de citas
router.get('/citas', listarCitas);
router.get('/citas/:id', validar({ params: idParams }), verCita);
router.post('/citas', validar({ body: citaAdminSchema }), crearCita);
router.put('/citas/:id', validar({ params: idParams, body: actualizarCitaSchema }), actualizarCita);
router.delete('/citas/:id', validar({ params: idParams }), eliminarCita);

// Gestion de medicos
router.get('/medicos', listarMedicos);
router.get('/medicos/:id', validar({ params: idParams }), verMedico); // nueva
router.post('/medicos', validar({ body: crearMedicoSchema }), crearMedico);
router.put('/medicos/:id', validar({ params: idParams, body: actualizarMedicoSchema }), actualizarMedico); // nueva
router.delete('/medicos/:id', validar({ params: idParams }), eliminarMedico);

// [IMPLEMENTACION 6] Nuevas: pacientes y sesiones
router.get('/pacientes', listarPacientes);
router.get('/sesiones', listarSesiones);
router.delete('/sesiones/:id', validar({ params: idParams }), revocarSesion);

export default router;
