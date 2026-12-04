import { Router } from 'express';
import { cancelarCita, listarMedicos, misCitas, solicitarCita } from '../controllers/paciente.controller';
import { autenticar, permitirRoles } from '../middlewares/auth';
import { validar } from '../middlewares/validar';
import { citaPacienteSchema } from '../schemes/cita.scheme';
import { idParams, sinCuerpo } from '../schemes/comunes.scheme';

const router = Router();

// Todas las rutas de este archivo: token valido + sesion abierta + rol paciente
router.use(autenticar, permitirRoles('paciente'));

router.get('/medicos', listarMedicos);
// [IMPLEMENTACION 6] el paciente ya no manda sus datos: salen de su cuenta (token)
router.post('/citas', validar({ body: citaPacienteSchema }), solicitarCita);
router.get('/citas', misCitas); // [IMPLEMENTACION 6] nueva
// [IMPLEMENTACION 6] nueva
router.put('/citas/:id/cancelar', validar({ params: idParams, body: sinCuerpo }), cancelarCita);

export default router;
