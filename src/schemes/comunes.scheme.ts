/*
 * [IMPLEMENTACION 1] Validacion con Zod 4 (reemplaza a express-validator de la V2).
 * Se usa Zod 4.6.7 o mayor: las versiones anteriores tienen la vulnerabilidad
 * GHSA-mrhx-c7xc-m3w5 (consumo excesivo de memoria al validar arreglos grandes).
 *
 * Como protege cada pieza:
 *   - z.string()    rechaza objetos y arreglos -> evita NoSQL injection ({"$ne": ""}).
 *   - .trim()       quita espacios sobrantes antes de medir y validar.
 *   - .regex()      lista blanca: SOLO pasan los caracteres permitidos. Ningun campo
 *                   de texto acepta < > " ' ; = { } $ ` |  -> bloquea XSS, SQL injection
 *                   e inyeccion de comandos.
 *   - z.strictObject() rechaza campos que la ruta no espera -> evita asignacion masiva
 *                   (ej. mandar "rol": "administrador" o "estado" en el registro).
 * Y despues, los controladores solo usan los datos que Zod ya limpio.
 */
import { z, type ZodType } from 'zod';
import { dentroDeHorario, esFechaReal, noEsPasada } from '../utils/fechas';
import { config } from '../config';

export const ROLES = ['paciente', 'medico', 'administrador'] as const;
export type Rol = (typeof ROLES)[number];

export const ESTADOS = ['pendiente', 'atendida', 'cancelada'] as const;

const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';

export const PATRONES = {
  nss: /^\d{11}$/,
  // 4 letras + fecha AAMMDD + sexo H/M + 5 letras + homoclave + digito
  curp: /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/,
  telefono: /^\d{10}$/,
  // Nombres: letras (con acentos), espacio, punto y guion. Sin comillas.
  nombre: new RegExp(`^[${LETRAS}][${LETRAS} .-]*$`),
  // Texto libre (sintomas): letras, numeros y puntuacion basica. Sin < > " ' ; = { } $ \` | \\
  texto: new RegExp(`^[${LETRAS}0-9 .,:¿?¡!()%°+/\\n\\r-]+$`),
  username: /^[a-zA-Z0-9._-]+$/,
  fecha: /^\d{4}-\d{2}-\d{2}$/,
  hora: /^([01]\d|2[0-3]):00$/,
};

// Mensaje cuando falta el campo o no es del tipo esperado (texto)
export const errorDeTipo =
  (campo: string, tipo = 'texto') =>
  (issue: { input: unknown }) =>
    issue.input === undefined ? `${campo}: es requerido` : `${campo}: debe ser ${tipo}`;

// Campo de texto con: tipo, recorte, largo minimo/maximo y lista blanca
function texto(campo: string, min: number, max: number, patron: RegExp, mensaje: string) {
  const largo = min === max ? `${campo}: debe tener ${min} caracteres` : `${campo}: debe tener entre ${min} y ${max} caracteres`;
  return z
    .string({ error: errorDeTipo(campo) })
    .trim()
    .min(min, largo)
    .max(max, largo)
    .regex(patron, `${campo}: ${mensaje}`);
}

export const campos = {
  nss: texto('nss', 11, 11, PATRONES.nss, 'deben ser 11 digitos'),
  curp: z
    .string({ error: errorDeTipo('curp') })
    .trim()
    .toUpperCase()
    .length(18, 'curp: debe tener 18 caracteres')
    .regex(PATRONES.curp, 'curp: formato de CURP invalido'),
  nombre: texto('nombre', 3, 80, PATRONES.nombre, 'solo letras, espacios, punto y guion'),
  telefono: texto('telefono', 10, 10, PATRONES.telefono, 'deben ser 10 digitos'),
  sintomas: texto('sintomas', 3, 500, PATRONES.texto, 'contiene caracteres no permitidos'),
  especialidad: texto('especialidad', 3, 60, PATRONES.nombre, 'solo letras, espacios, punto y guion'),
  username: texto('username', 3, 30, PATRONES.username, 'solo letras, numeros, punto, guion y guion bajo'),

  // La contrasena NO lleva lista blanca: se permite cualquier simbolo porque nunca se
  // muestra ni se mete en SQL; solo se pasa a bcrypt. Tampoco se recorta (trim).
  password: z
    .string({ error: errorDeTipo('password') })
    .min(8, 'password: minimo 8 caracteres')
    .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'password: maximo 72 bytes (limite de bcrypt)')
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'password: debe tener al menos una letra y un numero'),

  id: (campo: string) =>
    z
      .string({ error: errorDeTipo(campo) })
      .uuid(`${campo}: identificador invalido`),

  // Fecha para crear citas: formato, que exista y que no sea pasada
  fecha: z
    .string({ error: (issue) => (issue.input === undefined ? 'fecha: es requerida' : 'fecha: debe ser texto') })
    .regex(PATRONES.fecha, 'fecha: formato AAAA-MM-DD')
    .refine(esFechaReal, 'fecha: no existe en el calendario')
    .refine(noEsPasada, 'fecha: no puede ser una fecha pasada'),

  // Fecha sin la regla de "no pasada" (consultas del medico y citas que registra el admin)
  fechaConsulta: z
    .string({ error: errorDeTipo('fecha') })
    .regex(PATRONES.fecha, 'fecha: formato AAAA-MM-DD')
    .refine(esFechaReal, 'fecha: no existe en el calendario'),

  hora: z
    .string({ error: (issue) => (issue.input === undefined ? 'hora: es requerida' : 'hora: debe ser texto') })
    .regex(PATRONES.hora, 'hora: formato HH:00 (bloques de 1 hora)')
    .refine(dentroDeHorario, `hora: fuera del horario de atencion (${config.horaInicio}:00 a ${config.horaFin}:00)`),

  estado: z.enum(ESTADOS, { error: 'estado: debe ser pendiente, atendida o cancelada' }),
};

// Objeto estricto: rechaza campos de mas y cualquier cosa que no sea un objeto JSON
export const objeto = <T extends Record<string, ZodType>>(forma: T) =>
  z.strictObject(forma, {
    error: (issue) =>
      issue.code === 'invalid_type'
        ? issue.input === undefined
          ? 'Falta el cuerpo de la peticion'
          : 'Se esperaba un objeto JSON'
        : undefined,
  });

export const alMenosUnCampo = (datos: Record<string, unknown>): boolean =>
  Object.values(datos).some((v) => v !== undefined);

// Parametro :id de la URL
export const idParams = objeto({ id: campos.id('id') });

// Para rutas que no reciben cuerpo: si mandan algo, se rechaza
export const sinCuerpo = objeto({});
