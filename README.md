# API de Citas Médicas V3

Migración de la V2 a **TypeScript + Zod**, con **helmet**, control de acceso con **JWT + sesiones** y base de datos **SQLite** (better-sqlite3).
Se conserva todo lo de la V2: rate limit parejo (10 peticiones / 5 min por IP), CORS solo localhost, timeout de 5 s y filtrado contra XSS, SQL injection, NoSQL injection, inyección de comandos y asignación masiva.

> **Versión actual: 3.1.0.** El historial de versiones anteriores (V1 y V2) está en [`historial/`](historial/).

## Estructura

```
Citas_Medicas_V3/
├── citas-medicas/       ← el código del proyecto (esta carpeta)
│   ├── src/
│   │   ├── controllers/     lógica de cada ruta (qué hace)
│   │   │   ├── auth.controller.ts        registro, login, logout, perfil, sesiones
│   │   │   ├── paciente.controller.ts    médicos, pedir / ver / cancelar mis citas
│   │   │   ├── medico.controller.ts      agenda del día, marcar atendida
│   │   │   ├── admin.controller.ts       CRUD de citas y médicos, pacientes, sesiones
│   │   │   └── prueba.controller.ts      ruta lenta para demostrar el timeout
│   │   ├── middlewares/     se ejecutan antes de los controladores
│   │   │   ├── seguridad.ts   helmet: CSP, HSTS, frameguard, noSniff, Referrer-Policy
│   │   │   ├── cors.ts        solo orígenes localhost
│   │   │   ├── rateLimit.ts   10 peticiones / 5 min para toda la API
│   │   │   ├── timeout.ts     503 si no se responde en 5 s
│   │   │   ├── validar.ts     aplica los esquemas de Zod
│   │   │   ├── auth.ts        autenticar (JWT + sesión) y permitirRoles
│   │   │   └── errores.ts     404 y manejador central de errores
│   │   ├── routes/          URL + método → middlewares → controlador
│   │   ├── schemes/         esquemas de Zod (qué datos se aceptan)
│   │   ├── utils/           fechas, asignación de horario y manejo de sesiones/JWT
│   │   ├── config.ts        lee el .env (el servidor no arranca sin JWT_SECRET fuerte)
│   │   ├── db.ts            conexión SQLite y creación de tablas
│   │   ├── express.d.ts     tipos extra de req (req.usuario, req.validado)
│   │   ├── index.ts         arma la app y enciende el servidor
│   │   └── populate.ts      llena la base con datos de prueba
│   ├── public/              páginas demo (HTML, CSS y JS separados por la CSP)
│   ├── package.json, package-lock.json*, tsconfig.json, .env.example, README.md
│   └── citas-medicas-thunder.json   colección para Thunder Client
└── Documentos/
    ├── Citas_Medicas_V3_Codigo_Seguridad.pdf   evidencia del código (para el profe)
    ├── Manual_Pruebas_Seguridad_V3.docx        manual de pruebas editable
    ├── Manual_Pruebas_Seguridad_V3.pdf         manual de pruebas (para el profe)
    └── GUION_VIDEO.md                          libreto para grabar el video
```

\* `package-lock.json` se crea al correr `npm install` por primera vez.

## Cómo correrlo (Windows, PowerShell)

Requiere **Node 20, 22 o 24** (versiones LTS). better-sqlite3 descarga un binario ya compilado para esas versiones.

```powershell
npm install
copy .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copia el texto que imprime el último comando y pégalo en el `.env` como valor de `JWT_SECRET`. Sin un secreto de al menos 32 caracteres **el servidor no arranca** (a propósito).

```powershell
npm run populate   # crea data/citas.db con el admin, 2 médicos, 2 pacientes y 3 citas para mañana (BORRA lo que haya)
npm run dev        # servidor en modo desarrollo: http://localhost:3000
```

Otros comandos: `npm run typecheck` revisa los tipos sin compilar; `npm run build` compila a `dist/` y `npm start` corre lo compilado.

### Usuarios de prueba (los crea `npm run populate`)

| Usuario | Rol | Contraseña |
|---|---|---|
| admin | administrador | `ADMIN_PASSWORD` del .env |
| dra.lopez, dr.mendez | médico | `DEMO_PASSWORD` del .env |
| juan.perez, maria.torres | paciente | `DEMO_PASSWORD` del .env |

Páginas demo: `http://localhost:3000/` (acceso y registro), que redirige a `paciente.html`, `medico.html` o `admin.html` según el rol.

## Rutas

Todas, salvo registro y login, piden `Authorization: Bearer <token>` con una sesión abierta.

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| POST | /api/auth/registro | público | El paciente crea su cuenta |
| POST | /api/auth/login | público | Login de cualquier rol → token + sesión |
| POST | /api/auth/logout | cualquiera | Cierra la sesión actual (el token deja de servir) |
| GET | /api/auth/perfil | cualquiera | Mis datos |
| GET | /api/auth/sesiones | cualquiera | Mis sesiones abiertas |
| DELETE | /api/auth/sesiones/:id | cualquiera | Cerrar una de mis sesiones |
| GET | /api/pacientes/medicos | paciente | Médicos disponibles |
| POST | /api/pacientes/citas | paciente | Pedir cita (`medicoId`, `sintomas`, `fecha` opcional); la hora la asigna el sistema. Una cita por médico y por día (si no, 409) |
| GET | /api/pacientes/citas | paciente | Mis citas |
| PUT | /api/pacientes/citas/:id/cancelar | paciente | Cancelar una cita mía pendiente |
| GET | /api/medico/citas?fecha=AAAA-MM-DD | médico | Mi agenda del día |
| PUT | /api/medico/citas/:id/atender | médico | Marcar una cita mía como atendida |
| GET/POST | /api/admin/citas | admin | Listar / crear citas |
| GET/PUT/DELETE | /api/admin/citas/:id | admin | Ver / actualizar / borrar una cita |
| GET/POST | /api/admin/medicos | admin | Listar / dar de alta médicos |
| GET/PUT/DELETE | /api/admin/medicos/:id | admin | Ver / actualizar / borrar un médico |
| GET | /api/admin/pacientes | admin | Listar pacientes |
| GET | /api/admin/sesiones | admin | Todas las sesiones abiertas |
| DELETE | /api/admin/sesiones/:id | admin | Revocar una sesión (ej. token robado) |
| GET | /api/prueba/lenta?ms=8000 | público, solo desarrollo | Demostrar el timeout |

## Qué cambió respecto a la V2

| Tema | V2 | V3 |
|---|---|---|
| Lenguaje y validación | JavaScript + express-validator | TypeScript estricto + Zod (mismas listas blancas) |
| Cabeceras | 3 puestas a mano (nosniff, X-Frame-Options, Referrer-Policy) | helmet con las 5: CSP, HSTS, frameguard, noSniff, Referrer-Policy |
| Datos | Arreglos en memoria (se borraban al reiniciar) | SQLite con sentencias preparadas |
| Acceso | JWT solo; no se podía cerrar sesión | JWT + tabla de sesiones: logout y revocación reales |
| Token inválido | Respondía 403 | Responde 401 (403 queda para "no tienes permiso") |
| Paciente | Pedía cita sin cuenta, mandando NSS, CURP, nombre y teléfono | Tiene cuenta; sus datos salen del token, nadie pide a nombre de otro |
| Médico | `DELETE` borraba la cita | `PUT .../atender` la marca atendida y conserva el historial |
| Admin | Credenciales en el .env | Usuario en la base (lo crea `populate`) |
| Fecha de "hoy" | Se calculaba en UTC (después de las 6 p. m. en México ya era "mañana") | Hora local; además salta las horas que ya pasaron |
| bcrypt | 10 rondas | 12 rondas |

Se conservan igual: rate limit, CORS, timeout de 5 s (servidor, conexión y front), límite de 10 KB y la ruta `/api/prueba/lenta`.

**Si reutilizan el `.env` de la V2:** agreguen `DB_PATH`, `JWT_EXPIRA_MIN`, `MAX_SESIONES` y `DEMO_PASSWORD` (ver `.env.example`). `ADMIN_PASSWORD` ahora debe tener al menos 8 caracteres con letras y números, o `populate` no corre.

## Cómo se protege

**JWT + sesiones.** Cada login crea una fila en la tabla `sesiones` y el JWT lleva el id de esa sesión (`sid`). En cada petición se revisa la firma, el algoritmo (solo HS256), el emisor, la audiencia y la expiración del token, y **además** que la sesión siga abierta en SQLite. Así el logout, el administrador o un cambio de contraseña invalidan el token al instante, cosa que un JWT solo no puede hacer. Máximo 3 sesiones abiertas por usuario; la cuarta cierra la más vieja. Token y sesión duran 30 minutos.

**Zod.** Cada ruta valida params, query y body con un esquema. `z.string()` rechaza objetos (NoSQL injection), las listas blancas no aceptan `< > " ' ; = { } $` (XSS, SQL e inyección de comandos) y `z.strictObject()` rechaza campos de más (asignación masiva). Los controladores solo usan los datos que ya pasaron Zod. Se usa Zod 4.6.7 o mayor, porque las versiones anteriores tienen el aviso de seguridad GHSA-mrhx-c7xc-m3w5 (`npm audit` lo marca).

**SQLite.** Todas las consultas son sentencias preparadas con parámetros: los datos nunca se pegan dentro del SQL. Las contraseñas se guardan con bcrypt (12 rondas). Un índice único impide dos citas activas del mismo médico a la misma hora, aunque lleguen al mismo tiempo.

**helmet** (`src/middlewares/seguridad.ts`):

| # | Protección | Cabecera | Qué evita |
|---|---|---|---|
| 1 | Content Security Policy | `Content-Security-Policy` | Que se ejecuten scripts inyectados o de otros dominios (XSS) |
| 2 | HSTS | `Strict-Transport-Security: max-age=31536000; includeSubDomains` | Que el navegador use HTTP en lugar de HTTPS (downgrade). Solo surte efecto cuando el sitio se sirve por HTTPS |
| 3 | Frameguard | `X-Frame-Options: DENY` | Clickjacking (meter la página en un iframe) |
| 4 | noSniff | `X-Content-Type-Options: nosniff` | Que el navegador adivine el tipo de contenido |
| 5 | Referrer Policy | `Referrer-Policy: no-referrer` | Que se filtren nuestras URLs a sitios externos |

## Thunder Client y entregables

Importa `citas-medicas-thunder.json` (Collections → menú → Import). Las peticiones usan las variables `baseUrl`, `adminUser`, `adminPassword`, `demoPassword`, `tokenAdmin`, `tokenPaciente`, `tokenMedico`, `medicoId`, `pacienteId`, `sesionId` y `fecha`; si no aparecen al importar, créalas en la pestaña **Env** de Thunder Client. `adminUser`, `adminPassword` y `demoPassword` deben coincidir con `ADMIN_USERNAME`, `ADMIN_PASSWORD` y `DEMO_PASSWORD` del `.env`. La numeración de la colección es la misma del *Manual de pruebas de seguridad V3* y de `GUION_VIDEO.md`, que están en la carpeta `Documentos/`.

**Rate limit en las pruebas:** son 10 peticiones cada 5 minutos para toda la API. El contador vive en memoria, así que al reiniciar el servidor (Ctrl+C y `npm run dev`) vuelve a cero. Los datos ya **no** se pierden al reiniciar: viven en `data/citas.db`.
