/*
 * [IMPLEMENTACION 1] Filtrado de entradas en el BACKEND con express-validator.
 *
 * Estrategia de lista blanca: cada campo tiene un tipo, un largo y un patron
 * permitidos; todo lo que no coincide se rechaza con 400 antes de llegar
 * a la logica de la ruta. Que ataques frena:
 *   - XSS: ningun campo acepta < > " ' (no se puede armar una etiqueta HTML).
 *   - SQL injection: sin comillas ni ; ni = no se puede cerrar una cadena SQL
 *     ni encadenar otra consulta (ej. ' OR '1'='1 o '; DROP TABLE citas;--).
 *   - NoSQL injection: isString() rechaza objetos como {"$ne": ""}.
 *   - Inyeccion de comandos: sin ` $ | & ; no se pueden encadenar comandos.
 * Ademas:
 *   - isString() evita que manden objetos o arreglos en lugar de texto.
 *   - trim() quita espacios sobrantes; la CURP se pasa a mayusculas.
 *   - soloCampos() rechaza campos que la ruta no espera (ej. "id", "createdAt").
 *   - Las rutas usan matchedData(): solo trabajan con los datos ya validados.
 * El front valida lo mismo, pero el front se puede saltar (curl, Postman);
 * por eso la validacion que realmente protege es esta.
 */
const { body, param, query, validationResult } = require('express-validator');
const { validarFecha } = require('../utils/scheduler');

const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';

const PATRONES = {
  nss: /^\d{11}$/,
  // 4 letras + fecha AAMMDD + sexo H/M + 5 letras + homoclave + digito
  curp: /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/,
  telefono: /^\d{10}$/,
  // Nombres: letras (con acentos), espacio, punto y guion. Sin comillas.
  nombre: new RegExp(`^[${LETRAS}][${LETRAS} .-]*$`),
  // Texto libre (sintomas): letras, numeros y puntuacion basica.
  // Sin < > " ' ; = { } $ ` \\ | &  -> los caracteres que usan XSS, SQLi y NoSQLi
  texto: new RegExp(`^[${LETRAS}0-9 .,:¿?¡!()%°+/\\n\\r-]+$`),
  username: /^[a-zA-Z0-9._-]+$/,
  fecha: /^\d{4}-\d{2}-\d{2}$/,
  hora: /^([01]\d|2[0-3]):00$/,
};

const ESTADOS = ['pendiente', 'atendida', 'cancelada'];

// Regla reutilizable para campos de texto
function campoTexto(campo, { min, max, patron, mensaje, opcional = false, mayusculas = false }) {
  let regla = body(campo);
  if (opcional) regla = regla.optional();
  regla = regla
    .isString().withMessage(`${campo}: es requerido y debe ser texto`).bail()
    .trim();
  if (mayusculas) regla = regla.customSanitizer((v) => v.toUpperCase());
  return regla
    .isLength({ min, max }).withMessage(`${campo}: debe tener entre ${min} y ${max} caracteres`).bail()
    .matches(patron).withMessage(`${campo}: ${mensaje}`);
}

const reglaNss = (o) => campoTexto('nss', { min: 11, max: 11, patron: PATRONES.nss, mensaje: 'deben ser 11 digitos', ...o });
const reglaCurp = (o) => campoTexto('curp', { min: 18, max: 18, patron: PATRONES.curp, mensaje: 'formato de CURP invalido', mayusculas: true, ...o });
const reglaNombre = (o) => campoTexto('nombre', { min: 3, max: 80, patron: PATRONES.nombre, mensaje: 'solo letras, espacios, punto y guion', ...o });
const reglaTelefono = (o) => campoTexto('telefono', { min: 10, max: 10, patron: PATRONES.telefono, mensaje: 'deben ser 10 digitos', ...o });
const reglaSintomas = (o) => campoTexto('sintomas', { min: 3, max: 500, patron: PATRONES.texto, mensaje: 'contiene caracteres no permitidos', ...o });
const reglaMedicoId = (opcional = false) => {
  const r = body('medicoId');
  return (opcional ? r.optional() : r).isUUID().withMessage('medicoId: identificador invalido');
};
const reglaFechaFormato = (campo, opcional = false) => {
  const r = body(campo);
  return (opcional ? r.optional() : r)
    .isString().withMessage(`${campo}: es requerida`).bail()
    .matches(PATRONES.fecha).withMessage(`${campo}: usa el formato YYYY-MM-DD`).bail()
    .isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage(`${campo}: no es una fecha real`);
};
const reglaHora = (opcional = false) => {
  const r = body('hora');
  return (opcional ? r.optional() : r)
    .isString().withMessage('hora: es requerida').bail()
    .matches(PATRONES.hora).withMessage('hora: usa bloques de una hora, formato HH:00');
};
const reglaEstado = () => body('estado').optional().isIn(ESTADOS).withMessage(`estado: debe ser ${ESTADOS.join(', ')}`);

// Rechaza cualquier campo del body que la ruta no espera
function soloCampos(permitidos) {
  return (req, res, next) => {
    const extra = Object.keys(req.body || {}).filter((c) => !permitidos.includes(c));
    if (extra.length) {
      return res.status(400).json({ error: 'Datos invalidos', detalles: [`Campos no permitidos: ${extra.join(', ')}`] });
    }
    next();
  };
}

// En una actualizacion debe venir al menos un campo
function alMenosUnCampo(req, res, next) {
  if (!Object.keys(req.body || {}).length) {
    return res.status(400).json({ error: 'Datos invalidos', detalles: ['Manda al menos un campo para actualizar'] });
  }
  next();
}

// Revisa el resultado de todas las reglas; si alguna fallo, responde 400
function validar(req, res, next) {
  const resultado = validationResult(req);
  if (resultado.isEmpty()) return next();
  return res.status(400).json({
    error: 'Datos invalidos',
    detalles: resultado.array({ onlyFirstError: true }).map((e) => e.msg),
  });
}

const CAMPOS_CITA = ['nss', 'curp', 'nombre', 'telefono', 'sintomas', 'medicoId', 'fecha', 'hora', 'estado'];

module.exports = {
  // POST /api/auth/login
  reglasLogin: [
    soloCampos(['username', 'password']),
    campoTexto('username', { min: 3, max: 30, patron: PATRONES.username, mensaje: 'solo letras, numeros, punto, guion y guion bajo' }),
    body('password').isString().withMessage('password: es requerido').bail()
      .isLength({ min: 1, max: 72 }).withMessage('password: maximo 72 caracteres'),
    validar,
  ],

  // POST /api/pacientes/citas
  reglasCitaPaciente: [
    soloCampos(['nss', 'curp', 'nombre', 'telefono', 'sintomas', 'medicoId', 'fecha']),
    reglaNss(), reglaCurp(), reglaNombre(), reglaTelefono(), reglaSintomas(), reglaMedicoId(),
    body('fecha').optional()
      .isString().withMessage('fecha: debe ser texto').bail()
      .custom((fecha) => {
        const error = validarFecha(fecha); // formato, fecha real y no anterior a hoy
        if (error) throw new Error(`fecha: ${error}`);
        return true;
      }),
    validar,
  ],

  // POST /api/admin/citas
  reglasCitaAdmin: [
    soloCampos(CAMPOS_CITA),
    reglaNss(), reglaCurp(), reglaNombre(), reglaTelefono(), reglaSintomas(), reglaMedicoId(),
    reglaFechaFormato('fecha'), reglaHora(), reglaEstado(),
    validar,
  ],

  // PUT /api/admin/citas/:id  (todos opcionales, pero al menos uno)
  reglasActualizarCita: [
    param('id').isUUID().withMessage('id: identificador invalido'),
    soloCampos(CAMPOS_CITA),
    alMenosUnCampo,
    reglaNss({ opcional: true }), reglaCurp({ opcional: true }), reglaNombre({ opcional: true }),
    reglaTelefono({ opcional: true }), reglaSintomas({ opcional: true }), reglaMedicoId(true),
    reglaFechaFormato('fecha', true), reglaHora(true), reglaEstado(),
    validar,
  ],

  // POST /api/admin/medicos
  reglasMedico: [
    soloCampos(['nombre', 'especialidad', 'username', 'password']),
    reglaNombre(),
    campoTexto('especialidad', { min: 3, max: 60, patron: PATRONES.nombre, mensaje: 'solo letras, espacios, punto y guion' }),
    campoTexto('username', { min: 3, max: 30, patron: PATRONES.username, mensaje: 'solo letras, numeros, punto, guion y guion bajo' }),
    body('password').isString().withMessage('password: es requerido').bail()
      .isLength({ min: 8, max: 72 }).withMessage('password: entre 8 y 72 caracteres'),
    validar,
  ],

  // Cualquier ruta con :id
  reglasId: [param('id').isUUID().withMessage('id: identificador invalido'), validar],

  // GET /api/medico/citas?fecha=YYYY-MM-DD
  reglasFechaQuery: [
    query('fecha').optional()
      .isString().bail()
      .matches(PATRONES.fecha).withMessage('fecha: usa el formato YYYY-MM-DD').bail()
      .isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('fecha: no es una fecha real'),
    validar,
  ],

  // GET /api/prueba/lenta?ms=  (solo desarrollo)
  reglasDemoLenta: [
    query('ms').optional().isInt({ min: 0, max: 10000 }).withMessage('ms: entero entre 0 y 10000').toInt(),
    validar,
  ],

  PATRONES,
};
