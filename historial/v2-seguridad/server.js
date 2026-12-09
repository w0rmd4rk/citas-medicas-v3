const http = require('http');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { port, host, requestTimeoutMs } = require('./src/config');

const { corsOptions } = require('./src/middleware/corsConfig');
const { timeout } = require('./src/middleware/timeout');
const { apiLimiter } = require('./src/middleware/rateLimiter');
const { cabecerasSeguridad } = require('./src/middleware/cabeceras');

const authRoutes = require('./src/routes/auth.routes');
const patientRoutes = require('./src/routes/patient.routes');
const doctorRoutes = require('./src/routes/doctor.routes');
const adminRoutes = require('./src/routes/admin.routes');

const app = express();
app.disable('x-powered-by'); // no anunciar que el servidor usa Express

// [IMPLEMENTACION 1] Cabeceras de seguridad del navegador (refuerzo contra XSS y clickjacking).
// Van primero para que TODAS las respuestas las lleven, incluidos los rechazos (403, 429, 413, 503).
app.use(cabecerasSeguridad);

// [IMPLEMENTACION 3] CORS: solo origenes localhost (ver src/middleware/corsConfig.js)
app.use(cors(corsOptions));

// [IMPLEMENTACION 4] Timeout: si una peticion no se responde en 5 s -> 503
app.use(timeout(requestTimeoutMs));

// [IMPLEMENTACION 2] Rate limit parejo: 10 peticiones / 5 min por IP en TODA la API
app.use('/api', apiLimiter);

app.use(morgan('dev'));

// [IMPLEMENTACION 1] Filtro de entrada: solo JSON y maximo 10 KB por peticion
app.use(express.json({ limit: '10kb' }));

app.use(express.static('public')); // paginas demo: /paciente-demo.html, /medico-demo.html, /admin-demo.html

app.get('/', (req, res) => {
  res.json({ mensaje: 'API de Citas Medicas activa' });
});

app.use('/api/auth', authRoutes);         // login de medico/administrador
app.use('/api/pacientes', patientRoutes); // solicitar citas (publico)
app.use('/api/medico', doctorRoutes);     // consultar/liberar citas del dia
app.use('/api/admin', adminRoutes);       // CRUD de citas + gestion de medicos

// Ruta de prueba del timeout: solo existe fuera de produccion
if (process.env.NODE_ENV !== 'production') {
  app.use('/api/prueba', require('./src/routes/demo.routes'));
}

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejador de errores central
const MENSAJES_ERROR = {
  'entity.too.large': 'La peticion excede el tamano maximo permitido (10 KB)',
  'entity.parse.failed': 'El cuerpo de la peticion no es un JSON valido',
};
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (res.headersSent) return; // p. ej. el timeout ya respondio
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: MENSAJES_ERROR[err.type] || (status < 500 ? err.message : 'Error interno del servidor'),
  });
});

// [IMPLEMENTACION 4] Timeout a nivel de conexion: si un cliente tarda mas de 5 s
// en terminar de enviar su peticion (ataque tipo Slowloris), Node la corta con 408.
const server = http.createServer(
  {
    requestTimeout: requestTimeoutMs, // tiempo maximo para recibir la peticion completa
    headersTimeout: requestTimeoutMs, // tiempo maximo para recibir las cabeceras
    connectionsCheckingInterval: 1000, // revisar cada segundo (por defecto Node revisa cada 30 s)
  },
  app
);

server.listen(port, host, () => {
  console.log(`Servidor escuchando en http://${host === '127.0.0.1' ? 'localhost' : host}:${port}`);
  console.log(`Solo acepta conexiones locales (${host}). Timeout: ${requestTimeoutMs / 1000} s`);
});
