/*
 * Arranque en Render: si la base esta vacia (disco gratis = se borra en cada deploy),
 * corre populate una vez y despues levanta el servidor. Si ya hay datos, no los toca.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { crearTablas, db } from './db';

crearTablas();
const { total } = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get() as { total: number };
// No se cierra la conexion: index.ts reutiliza este mismo modulo db (queda en cache de require).

if (total === 0) {
  console.log('Base vacia: corriendo populate...');
  execFileSync(process.execPath, [path.join(__dirname, 'populate.js')], { stdio: 'inherit' });
}

require('./index');
