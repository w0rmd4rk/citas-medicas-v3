/*
 * [IMPLEMENTACION 1] Middleware que aplica los esquemas de Zod a params, query y body.
 * Si algo no cumple -> 400 con la lista de errores y la ruta NO se ejecuta.
 * Si todo cumple, los datos limpios quedan en req.validado y los controladores
 * solo trabajan con esos (nunca con req.body directo).
 */
import type { Request, RequestHandler } from 'express';
import type { z, ZodType } from 'zod';

type Parte = 'params' | 'query' | 'body';
type Esquemas = Partial<Record<Parte, ZodType>>;

function mensaje(issue: z.core.$ZodIssue): string {
  if (issue.code === 'unrecognized_keys') {
    return `Campos no permitidos: ${issue.keys.join(', ')}`;
  }
  return issue.message;
}

export const validar =
  (esquemas: Esquemas): RequestHandler =>
  (req, res, next) => {
    const detalles: string[] = [];
    const validado: NonNullable<Request['validado']> = {};

    for (const parte of ['params', 'query', 'body'] as const) {
      const esquema = esquemas[parte];
      if (!esquema) continue;

      // Sin cuerpo (o sin Content-Type JSON) se toma como objeto vacio
      const entrada: unknown = parte === 'body' ? (req.body ?? {}) : req[parte];
      const resultado = esquema.safeParse(entrada);

      if (resultado.success) validado[parte] = resultado.data;
      else detalles.push(...resultado.error.issues.map(mensaje));
    }

    if (detalles.length > 0) {
      res.status(400).json({ error: 'Datos invalidos', detalles });
      return;
    }

    req.validado = validado;
    next();
  };

// Obtiene los datos ya validados con su tipo
export const datos = <T>(req: Request, parte: Parte): T => req.validado?.[parte] as T;
