/*
 * [IMPLEMENTACION 5] Llena la base con datos de prueba:  npm run populate
 * OJO: borra todo lo que haya en la base y la deja como nueva.
 *
 * Las contrasenas salen del .env (ADMIN_PASSWORD y DEMO_PASSWORD) y se guardan
 * como hash de bcrypt, nunca en texto plano.
 */
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from './config';
import { ahora, crearTablas, db } from './db';
import { hoy, sumarDias } from './utils/fechas';

const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
const adminPassword = process.env.ADMIN_PASSWORD ?? '';
const demoPassword = process.env.DEMO_PASSWORD ?? '';

for (const [nombre, valor] of [
  ['ADMIN_PASSWORD', adminPassword],
  ['DEMO_PASSWORD', demoPassword],
] as const) {
  if (valor.length < 8 || !/[A-Za-z]/.test(valor) || !/\d/.test(valor)) {
    console.error(`${nombre} falta en el .env o es debil (minimo 8 caracteres, con letras y numeros).`);
    process.exit(1);
  }
}

crearTablas();

const hashAdmin = bcrypt.hashSync(adminPassword, config.bcryptRondas);
const hashDemo = bcrypt.hashSync(demoPassword, config.bcryptRondas);

const insertarUsuario = db.prepare(
  `INSERT INTO usuarios (id, username, password_hash, rol, nombre, creado_en)
   VALUES (@id, @username, @hash, @rol, @nombre, @creado)`
);
const insertarMedico = db.prepare('INSERT INTO medicos (usuario_id, especialidad) VALUES (?, ?)');
const insertarPaciente = db.prepare('INSERT INTO pacientes (usuario_id, nss, curp, telefono) VALUES (?, ?, ?, ?)');
const insertarCita = db.prepare(
  `INSERT INTO citas (id, paciente_id, medico_id, sintomas, fecha, hora, estado, creado_en)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
);

const medicos = [
  { nombre: 'Dra. Ana López', especialidad: 'Medicina general', username: 'dra.lopez' },
  { nombre: 'Dr. Carlos Méndez', especialidad: 'Pediatría', username: 'dr.mendez' },
];
const pacientes = [
  { nombre: 'Juan Pérez Gómez', nss: '12345678901', curp: 'PEGJ900101HMNRMN09', telefono: '4431234567', username: 'juan.perez' },
  { nombre: 'María Torres Ruiz', nss: '10987654321', curp: 'TORM950505MMNRZR02', telefono: '4437654321', username: 'maria.torres' },
];

const ids = { medicos: [] as string[], pacientes: [] as string[] };
const manana = sumarDias(hoy(), 1);

db.transaction(() => {
  // Se vacia en orden inverso a las llaves foraneas
  db.exec('DELETE FROM sesiones; DELETE FROM citas; DELETE FROM pacientes; DELETE FROM medicos; DELETE FROM usuarios;');

  insertarUsuario.run({
    id: randomUUID(),
    username: adminUsername,
    hash: hashAdmin,
    rol: 'administrador',
    nombre: 'Administrador',
    creado: ahora(),
  });

  for (const m of medicos) {
    const id = randomUUID();
    insertarUsuario.run({ id, username: m.username, hash: hashDemo, rol: 'medico', nombre: m.nombre, creado: ahora() });
    insertarMedico.run(id, m.especialidad);
    ids.medicos.push(id);
  }

  for (const p of pacientes) {
    const id = randomUUID();
    insertarUsuario.run({ id, username: p.username, hash: hashDemo, rol: 'paciente', nombre: p.nombre, creado: ahora() });
    insertarPaciente.run(id, p.nss, p.curp, p.telefono);
    ids.pacientes.push(id);
  }

  // Juan no tiene cita con la Dra. Lopez manana: asi puede pedirla en las pruebas
  insertarCita.run(randomUUID(), ids.pacientes[1], ids.medicos[0], 'Revision general', manana, '09:00', 'pendiente', ahora());
  insertarCita.run(randomUUID(), ids.pacientes[1], ids.medicos[1], 'Tos y dolor de garganta', manana, '09:00', 'pendiente', ahora());
  insertarCita.run(randomUUID(), ids.pacientes[0], ids.medicos[1], 'Dolor de cabeza y fiebre', manana, '10:00', 'pendiente', ahora());
})();

console.log(`Base lista en ${config.dbPath}\n`);
console.table([
  { usuario: adminUsername, rol: 'administrador', password: '(ADMIN_PASSWORD del .env)' },
  ...medicos.map((m) => ({ usuario: m.username, rol: 'medico', password: '(DEMO_PASSWORD del .env)' })),
  ...pacientes.map((p) => ({ usuario: p.username, rol: 'paciente', password: '(DEMO_PASSWORD del .env)' })),
]);
console.log(`\n3 citas pendientes para mañana (${manana}).`);
db.close();
