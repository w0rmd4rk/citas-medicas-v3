import { Router } from 'express';
import { rutaLenta } from '../controllers/prueba.controller';
import { validar } from '../middlewares/validar';
import { lentaSchema } from '../schemes/prueba.scheme';

const router = Router();

// Solo existe fuera de produccion (ver index.ts)
router.get('/lenta', validar({ query: lentaSchema }), rutaLenta);

export default router;
