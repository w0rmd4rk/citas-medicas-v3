/*
 * Le dice a TypeScript que el objeto req de Express tiene dos campos extra
 * que agregan nuestros middlewares:
 *   - usuario:  lo llena autenticar() despues de revisar JWT + sesion.
 *   - validado: lo llena validar() con los datos que ya pasaron Zod.
 */
import type { Rol } from './schemes/comunes.scheme';

declare global {
  namespace Express {
    interface Request {
      usuario?: {
        id: string;
        rol: Rol;
        username: string;
        nombre: string;
        sesionId: string;
      };
      validado?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
    }
  }
}

export {};
