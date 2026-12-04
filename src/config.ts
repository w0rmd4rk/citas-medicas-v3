/*
 * Configuracion central. Todo sale del archivo .env para no dejar
 * secretos ni valores sensibles escritos en el codigo.
 */
import 'dotenv/config';

const entero = (valor: string | undefined, porDefecto: number): number => {
  const n = Number.parseInt(valor ?? '', 10);
  return Number.isNaN(n) ? porDefecto : n;
};

// Buena practica: si el secreto del JWT falta o es debil, el servidor NO arranca.
// (En la V2 habia un valor por defecto; si alguien olvidaba el .env, cualquiera
// que leyera el codigo podia firmar tokens de administrador.)
const jwtSecret = process.env.JWT_SECRET ?? '';
if (jwtSecret.length < 32) {
  throw new Error(
    'JWT_SECRET falta o tiene menos de 32 caracteres. Revisa tu archivo .env (instrucciones en .env.example).'
  );
}

export const config = {
  entorno: process.env.NODE_ENV ?? 'development',
  port: entero(process.env.PORT, 3000),
  // El servidor solo escucha en la interfaz local
  host: process.env.HOST ?? '127.0.0.1',
  dbPath: process.env.DB_PATH ?? 'data/citas.db',

  // JWT + sesiones
  jwtSecret,
  jwtExpiraMin: entero(process.env.JWT_EXPIRA_MIN, 30),
  jwtEmisor: 'citas-medicas-api',
  jwtAudiencia: 'citas-medicas-web',
  maxSesionesPorUsuario: entero(process.env.MAX_SESIONES, 3),
  bcryptRondas: 12,

  // Horario de atencion
  horaInicio: entero(process.env.WORK_START_HOUR, 9),
  horaFin: entero(process.env.WORK_END_HOUR, 17),

  // Origenes extra permitidos por CORS (produccion, p. ej. https://citas-medicas-v3.onrender.com)
  // Ademas se agrega RENDER_EXTERNAL_URL, que Render define solo con la URL publica exacta del servicio.
  // Se quitan espacios y la "/" final para que un error de captura no bloquee la app (sigue siendo lista exacta).
  origenesPermitidos: [...(process.env.ALLOWED_ORIGINS ?? '').split(','), process.env.RENDER_EXTERNAL_URL ?? '']
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),

  // Proxies de confianza (cuantos saltos). En Render la peticion llega a traves de su proxy, asi que hay que
  // confiar en 1 salto para ver la IP real de cada persona; sin esto TODOS compartian el mismo limite.
  // En local queda en 0: si se confiara, cualquiera podria falsificar X-Forwarded-For y saltarse el limite.
  // Render define la variable RENDER=true; TRUST_PROXY permite ajustarlo a mano.
  // En Render la cadena es: cliente -> Cloudflare -> proxy interno -> balanceador interno (3 saltos).
  // Con 3 saltos de confianza, req.ip es la IP real del cliente; una IP falsa que mande el cliente en
  // X-Forwarded-For queda a la izquierda de la suya y se ignora.
  trustProxy: ((): number | string => {
    const v = (process.env.TRUST_PROXY ?? '').trim();
    if (/^\d+$/.test(v)) return Number(v);
    if (v) return v;
    return process.env.RENDER ? 3 : 0;
  })(),

  // Rate limit parejo para toda la API: 10 peticiones cada 5 minutos por IP
  rateLimitVentanaMin: entero(process.env.RATE_LIMIT_WINDOW_MIN, 5),
  rateLimitMax: entero(process.env.RATE_LIMIT_MAX, 10),

  // Timeout de 5 segundos
  timeoutMs: entero(process.env.REQUEST_TIMEOUT_MS, 5000),
} as const;
