/*
 * Pruebas de integracion: levantan el servidor real (SQLite de prueba) y le hacen
 * peticiones HTTP. Sin dependencias extra: node:test + fetch de Node.
 * Correr:  npm test
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

const PORT = 3100;
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { username: 'admin', password: 'ClaveDePruebas123' };

const env = {
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(PORT),
  HOST: '127.0.0.1',
  DB_PATH: 'data/test.db',
  JWT_SECRET: process.env.JWT_SECRET || 'secreto-solo-para-pruebas-de-ci-0123456789abcdef',
  ADMIN_USERNAME: ADMIN.username,
  ADMIN_PASSWORD: ADMIN.password,
  DEMO_PASSWORD: 'Demo12345',
  RATE_LIMIT_MAX: '1000', // las pruebas hacen muchas peticiones
};

let servidor: ChildProcess;

before(async () => {
  execFileSync(process.execPath, ['--import', 'tsx', 'src/populate.ts'], { env, stdio: 'ignore' });
  servidor = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], { env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {
      /* el servidor aun no arranca */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('El servidor no arranco a tiempo');
});

after(() => {
  servidor?.kill();
});

const post = (ruta: string, cuerpo: unknown, token?: string) =>
  fetch(`${BASE}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(cuerpo),
  });

async function loginAdmin(): Promise<string> {
  const r = await post('/api/auth/login', ADMIN);
  assert.equal(r.status, 200);
  const j = (await r.json()) as { token: string };
  assert.ok(j.token);
  return j.token;
}

describe('Disponibilidad y cabeceras (helmet)', () => {
  test('GET /health responde 200', async () => {
    const r = await fetch(`${BASE}/health`);
    assert.equal(r.status, 200);
  });

  test('las respuestas llevan CSP, frameguard, nosniff y referrer-policy', async () => {
    const r = await fetch(`${BASE}/health`);
    assert.match(r.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(r.headers.get('x-powered-by'), null);
  });
});

describe('Autenticacion y roles', () => {
  test('login correcto devuelve token', async () => {
    await loginAdmin();
  });

  test('login con clave incorrecta -> 401', async () => {
    const r = await post('/api/auth/login', { username: ADMIN.username, password: 'incorrecta1' });
    assert.equal(r.status, 401);
  });

  test('ruta protegida sin token -> 401', async () => {
    const r = await fetch(`${BASE}/api/auth/perfil`);
    assert.equal(r.status, 401);
  });

  test('con token valido se ve el perfil', async () => {
    const token = await loginAdmin();
    const r = await fetch(`${BASE}/api/auth/perfil`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(r.status, 200);
  });

  test('el admin NO puede usar rutas de paciente (rol) -> 403', async () => {
    const token = await loginAdmin();
    const r = await fetch(`${BASE}/api/pacientes/citas`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(r.status, 403);
  });

  test('tras logout el token deja de servir (sesion cerrada) -> 401', async () => {
    const token = await loginAdmin();
    assert.equal((await post('/api/auth/logout', {}, token)).status, 200);
    const r = await fetch(`${BASE}/api/auth/perfil`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(r.status, 401);
  });
});

describe('Filtrado de entradas (Zod)', () => {
  test('payload XSS en username -> 400', async () => {
    const r = await post('/api/auth/login', { username: '<script>alert(1)</script>', password: 'x' });
    assert.equal(r.status, 400);
  });

  test('inyeccion SQL en username -> 400', async () => {
    const r = await post('/api/auth/login', { username: "admin' OR '1'='1", password: 'x' });
    assert.equal(r.status, 400);
  });

  test('NoSQL injection (objeto en vez de texto) -> 400', async () => {
    const r = await post('/api/auth/login', { username: { $ne: null }, password: { $ne: null } });
    assert.equal(r.status, 400);
  });

  test('campos extra (intento de mass assignment de rol) -> 400', async () => {
    const r = await post('/api/auth/login', { ...ADMIN, rol: 'administrador' });
    assert.equal(r.status, 400);
  });

  test('cuerpo mayor a 10 KB se rechaza', async () => {
    const r = await post('/api/auth/login', { username: 'a'.repeat(20000), password: 'x' });
    assert.ok(r.status === 413 || r.status === 400);
  });
});

describe('CORS', () => {
  test('origen externo -> 403', async () => {
    const r = await fetch(`${BASE}/health`, { headers: { Origin: 'https://sitio-malo.com' } });
    assert.equal(r.status, 403);
  });

  test('origen localhost permitido', async () => {
    const r = await fetch(`${BASE}/health`, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(r.status, 200);
  });
});

describe('Rate limit por persona', () => {
  test('una cabecera X-Forwarded-For falsa no reinicia el contador', async () => {
    const pedir = (ip: string) =>
      fetch(`${BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: JSON.stringify({ username: 'nadie', password: 'x' }),
      });
    const restantes = (r: Response) => Number(r.headers.get('ratelimit-remaining'));
    const r1 = await pedir('1.1.1.1');
    const r2 = await pedir('2.2.2.2');
    // Si el servidor creyera la cabecera, cada "IP" tendria su propio contador y r2 no bajaria
    assert.equal(restantes(r2), restantes(r1) - 1);
  });
});
