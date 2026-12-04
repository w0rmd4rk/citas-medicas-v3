import { Router } from 'express';
import {
  cerrarMiSesion,
  login,
  logout,
  misSesiones,
  perfil,
  registro,
} from '../controllers/auth.controller';
import { autenticar } from '../middlewares/auth';
import { validar } from '../middlewares/validar';
import { loginSchema, registroSchema } from '../schemes/auth.scheme';
import { idParams, sinCuerpo } from '../schemes/comunes.scheme';

const router = Router();

// Publicas (lo unico de la API que no pide token)
// [IMPLEMENTACION 6] /registro es nueva: el paciente crea su cuenta
router.post('/registro', validar({ body: registroSchema }), registro);
router.post('/login', validar({ body: loginSchema }), login);

// [IMPLEMENTACION 6] Rutas nuevas de sesion. Requieren token + sesion abierta (cualquier rol)
router.post('/logout', autenticar, validar({ body: sinCuerpo }), logout);
router.get('/perfil', autenticar, perfil);
router.get('/sesiones', autenticar, misSesiones);
router.delete('/sesiones/:id', autenticar, validar({ params: idParams }), cerrarMiSesion);

export default router;
