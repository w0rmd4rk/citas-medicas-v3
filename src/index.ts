/*
 * Punto de entrada de la API de citas medicas V3.
 * El orden de los middlewares importa: cada peticion pasa por ellos de arriba hacia abajo.
 */
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config';
import { crearTablas, db } from './db';
import { corsOptions } from './middlewares/cors';
import { manejadorErrores, noEncontrado } from './middlewares/errores';
import { limitadorGlobal } from './middlewares/rateLimit';
import { cabecerasSeguridad } from './middlewares/seguridad';
import { timeout } from './middlewares/timeout';
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import medicoRoutes from './routes/medico.routes';
import pacienteRoutes from './routes/paciente.routes';
import pruebaRoutes from './routes/prueba.routes';
import { limpiarSesionesViejas } from './utils/sesiones';

// [IMPLEMENTACION 5] crea las tablas de SQLite si no existen (no borra nada)
crearTablas();

const { total } = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get() as { total: number };
if (total === 0) console.warn('La base esta vacia: corre "npm run populate" para crear el administrador y los datos de prueba.');

const app = express();
app.disable('x-powered-by'); // no anunciar que el servidor usa Express
// IP real del cliente detras del proxy de Render (rate limit por persona). En local vale 0 (no se confia).
app.set('trust proxy', config.trustProxy);

// 1) [IMPLEMENTACION 2] helmet: CSP, HSTS, frameguard, noSniff y Referrer-Policy en TODAS las respuestas
app.use(cabecerasSeguridad);

// 2) [V2] CORS: solo origenes localhost
app.use(cors(corsOptions));

// Health check para Render y el smoke test del CD (sin datos, sin rate limit)
app.get('/health', (_req, res) => {
  res.json({ estado: 'ok' });
});

// 3) [V2] Timeout: si una peticion no se responde en 5 s -> 503
app.use(timeout(config.timeoutMs));

// En produccion el log de acceso incluye la IP del cliente (auditoria); en desarrollo, formato corto con colores
app.use(morgan(config.entorno === 'production' ? ':remote-addr xff=":req[x-forwarded-for]" :method :url :status :response-time ms' : 'dev'));

// 4) Paginas demo (HTML, CSS, JS). No cuentan para el rate limit: no son entradas de datos
app.use(express.static(path.join(__dirname, '..', 'public')));

// 5) [V2] Rate limit parejo para toda la API: 10 peticiones cada 5 minutos por IP
app.use('/api', limitadorGlobal);

// 6) [V2] Solo JSON y maximo 10 KB por peticion
app.use(express.json({ limit: '10kb' }));

// 7) Rutas: [IMPLEMENTACION 1] Zod + [IMPLEMENTACION 4] JWT, sesion y rol + [IMPLEMENTACION 6] rutas nuevas
app.use('/api/auth', authRoutes); //         registro, login, logout, perfil, sesiones
app.use('/api/pacientes', pacienteRoutes); // pedir, ver y cancelar mis citas
app.use('/api/medico', medicoRoutes); //      citas del dia y marcar atendida
app.use('/api/admin', adminRoutes); //        CRUD de citas y medicos, pacientes, sesiones

if (config.entorno !== 'production') {
  app.use('/api/prueba', pruebaRoutes); //    ruta lenta para demostrar el timeout
}

app.use(noEncontrado);
app.use(manejadorErrores);

// [V2] Timeout a nivel conexion: si un cliente tarda mas de 5 s en terminar de enviar
// su peticion (ataque tipo Slowloris), Node la corta con 408.
const servidor = http.createServer(
  {
    requestTimeout: config.timeoutMs, // tiempo maximo para recibir la peticion completa
    headersTimeout: config.timeoutMs, // tiempo maximo para recibir las cabeceras
    connectionsCheckingInterval: 1000, // revisar cada segundo (por defecto Node revisa cada 30 s)
  },
  app
);

servidor.listen(config.port, config.host, () => {
  console.log(`Servidor escuchando en http://${config.host === '127.0.0.1' ? 'localhost' : config.host}:${config.port}`);
  console.log(`Solo acepta conexiones locales (${config.host}). Timeout: ${config.timeoutMs / 1000} s`);
});

// Cada 10 minutos se borran de la base las sesiones viejas
setInterval(limpiarSesionesViejas, 10 * 60 * 1000).unref();
