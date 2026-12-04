import { z } from 'zod';
import { objeto } from './comunes.scheme';

// GET /api/prueba/lenta?ms=8000 (solo para demostrar el timeout).
// Igual que en la V2: ms es opcional (por defecto 8000) y va de 0 a 10000.
export const lentaSchema = objeto({
  ms: z
    .string({ error: 'ms: entero entre 0 y 10000' })
    .regex(/^\d{1,5}$/, 'ms: entero entre 0 y 10000')
    .transform(Number)
    .pipe(z.number().max(10000, 'ms: entero entre 0 y 10000'))
    .default(8000), // en Zod 4 el valor por defecto ya es el resultado final (numero)
});

export type LentaDatos = z.infer<typeof lentaSchema>;
