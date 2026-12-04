import { Router } from 'express';
import { atenderCita, citasDelDia } from '../controllers/medico.controller';
import { autenticar, permitirRoles } from '../middlewares/auth';
import { validar } from '../middlewares/validar';
import { consultaFechaSchema } from '../schemes/cita.scheme';
import { idParams, sinCuerpo } from '../schemes/comunes.scheme';

const router = Router();

// Todas las rutas de este archivo: token valido + sesion abierta + rol medico
router.use(autenticar, permitirRoles('medico'));

router.get('/citas', validar({ query: consultaFechaSchema }), citasDelDia);
// [IMPLEMENTACION 6] antes DELETE (borraba la cita); ahora la marca atendida
router.put('/citas/:id/atender', validar({ params: idParams, body: sinCuerpo }), atenderCita);

export default router;
