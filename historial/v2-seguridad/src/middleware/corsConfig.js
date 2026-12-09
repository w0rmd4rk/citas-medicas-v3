/*
 * [IMPLEMENTACION 3] CORS: solo se acepta trafico de origenes localhost.
 *
 * Se permiten:  http(s)://localhost, http(s)://127.0.0.1 y http(s)://[::1]
 *               en cualquier puerto (ej. http://localhost:3000, http://127.0.0.1:5500).
 * Se rechaza:   cualquier otro origen, incluido "null" (archivos abiertos con file://)
 *               y trucos como http://localhost.sitio-malo.com (la regex esta anclada con ^ y $).
 */
const ORIGEN_PERMITIDO = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;

const corsOptions = {
  origin(origin, callback) {
    // Sin cabecera Origin la peticion no viene de una pagina de otro sitio
    // (curl, Postman o la misma pagina pidiendo un GET). CORS no aplica ahi;
    // esos clientes se controlan con el rate limit, el JWT y el bind a 127.0.0.1.
    if (!origin) return callback(null, true);

    if (ORIGEN_PERMITIDO.test(origin)) return callback(null, true);

    const error = new Error('Origen no permitido por CORS');
    error.status = 403;
    return callback(error); // el manejador de errores responde 403
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};

module.exports = { corsOptions, ORIGEN_PERMITIDO };
