# V2 · Endurecimiento de la V1

Segunda iteración: misma API de la V1 con defensas contra los ataques más comunes.

## Qué agregó sobre la V1
- Validación de entradas con **express-validator** y **listas blancas** (`src/middleware/validators.js`), más filtrado y escape de HTML en el front contra XSS (`public/js/seguridad.js`).
- Protección contra XSS, inyección SQL, inyección NoSQL, inyección de comandos y asignación masiva.
- **Rate limit** en toda la API: 10 peticiones cada 5 minutos por IP (en la V1 solo protegía el endpoint público).
- **CORS** restringido a orígenes `localhost`.
- **Timeout de 5 s** en servidor, conexión y front, y límite de 10 KB en el cuerpo.
- Tres cabeceras puestas a mano (`nosniff`, `X-Frame-Options`, `Referrer-Policy`).
- El servidor escucha solo en `127.0.0.1`.
- Regla de negocio: una cita por paciente, por médico y por día.

## Limitaciones que resolvió la V3
- Si falta `JWT_SECRET` o `ADMIN_PASSWORD` en el `.env`, `config.js` usa valores por defecto débiles. La V3 se niega a arrancar sin un secreto fuerte.
- Datos en memoria, JWT sin cierre de sesión real, el paciente pide cita sin cuenta y el médico borra la cita en vez de marcarla atendida.

Evidencia del código de seguridad: [docs/Citas_Medicas_V2_Codigo_Seguridad.pdf](docs/Citas_Medicas_V2_Codigo_Seguridad.pdf).

Ver [V3 (raíz del repo)](../../README.md).

---

# API de Citas Médicas

API REST en Node.js/Express para gestionar citas médicas con tres roles:
**paciente** (sin autenticación), **médico** y **administrador** (autenticados con JWT).

## Instalación

```bash
npm install
cp .env.example .env
# edita .env y define JWT_SECRET, ADMIN_USERNAME y ADMIN_PASSWORD
npm start        # o: npm run dev (con nodemon)
```

El servidor levanta en `http://localhost:3000` por defecto.

### Páginas de demo (sin escribir tokens o IDs a mano)

Con el servidor corriendo, abre en el navegador:

| Rol           | URL                                              | Qué hace |
|---------------|---------------------------------------------------|----------|
| Paciente      | `http://localhost:3000/paciente-demo.html`        | Elige médico de una lista y solicita cita |
| Médico        | `http://localhost:3000/medico-demo.html`          | Login, ve sus citas de hoy, botón "Liberar" por cita |
| Administrador | `http://localhost:3000/admin-demo.html`           | Login, agrega/elimina médicos, ve y elimina cualquier cita |

Son páginas de prueba mínimas (guardan el token solo en memoria del navegador,
se pierde al recargar); no reemplazan un frontend de producción, pero permiten
probar el flujo completo de cada rol sin usar Thunder Client.

## Modelo de datos

- **Médico**: `id, nombre, especialidad, username, passwordHash`
- **Cita**: `id, nss, curp, nombre, telefono, sintomas, medicoId, medicoNombre, fecha, hora, estado, createdAt`

Los datos se guardan **en memoria** (se pierden al reiniciar el servidor). Es una base
suficiente para desarrollo/pruebas; para producción se recomienda sustituir
`src/data/store.js` por una base de datos real.

## Autenticación

- El **administrador** existe desde el arranque con las credenciales de `.env`
  (`ADMIN_USERNAME` / `ADMIN_PASSWORD`). Su contraseña se hashea en memoria al iniciar.
- Los **médicos** se crean vía el endpoint de administración y luego inician sesión
  con su propio `username`/`password`.
- El **paciente no requiere autenticación** para solicitar una cita.
- Los tokens JWT expiran en `JWT_EXPIRES_IN` (por defecto **30 minutos**).

### POST `/api/auth/login`

```json
{ "username": "admin", "password": "<ADMIN_PASSWORD>" }
```

Respuesta:

```json
{ "token": "eyJhbGciOi...", "role": "administrador", "expiresIn": "30m" }
```

Envía el token en las rutas protegidas como:
`Authorization: Bearer <token>`

## Endpoints

### Paciente (público)

| Método | Ruta                     | Descripción                         |
|--------|--------------------------|--------------------------------------|
| GET    | `/api/pacientes/medicos` | Lista de médicos para elegir         |
| POST   | `/api/pacientes/citas`   | Solicita una cita                    |

`POST /api/pacientes/citas` — body:

```json
{
  "nss": "12345678901",
  "curp": "ABCD010101HDFXYZ09",
  "nombre": "Juan Pérez",
  "telefono": "4431234567",
  "sintomas": "Dolor de cabeza y fiebre",
  "medicoId": "<id-del-medico>",
  "fecha": "2026-09-25"
}
```

`fecha` es **opcional** (formato `YYYY-MM-DD`); si no se manda, se agenda para hoy.
"Hoy" es la fecha local del servidor, y para hoy se saltan las horas que ya pasaron o están en curso.
Un paciente (mismo NSS) solo puede tener una cita por médico y por día; una segunda solicitud responde `409`.
No puede ser una fecha anterior a hoy.

Respuesta (la cita se asigna al primer bloque libre de una hora, dentro del horario laboral):

```json
{
  "mensaje": "Cita agendada correctamente",
  "citaId": "9f2c...",
  "medico": "Dra. López",
  "fecha": "2026-09-22",
  "hora": "10:00"
}
```

Si no hay bloques disponibles ese día, responde `409`.

> **Rate limiting:** toda la API (`/api/*`) comparte un límite parejo de
> 10 peticiones cada 5 minutos por IP (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MIN`).
> Al excederse responde `429`. Reiniciar el servidor reinicia el contador.

### Médico (requiere JWT, rol `medico`)

| Método | Ruta                       | Descripción                              |
|--------|----------------------------|-------------------------------------------|
| GET    | `/api/medico/citas`        | Citas del día (usa `?fecha=YYYY-MM-DD`)   |
| DELETE | `/api/medico/citas/:id`    | Libera/termina la cita y la quita de la cola |

### Administrador (requiere JWT, rol `administrador`)

| Método | Ruta                      | Descripción                     |
|--------|---------------------------|----------------------------------|
| GET    | `/api/admin/citas`        | Lista todas las citas            |
| GET    | `/api/admin/citas/:id`    | Detalle de una cita              |
| POST   | `/api/admin/citas`        | Crea una cita manualmente        |
| PUT    | `/api/admin/citas/:id`    | Actualiza cualquier campo        |
| DELETE | `/api/admin/citas/:id`    | Elimina una cita                 |
| GET    | `/api/admin/medicos`      | Lista médicos                    |
| POST   | `/api/admin/medicos`      | Agrega un médico al sistema      |
| DELETE | `/api/admin/medicos/:id`  | Elimina un médico                |

`POST /api/admin/medicos` — body:

```json
{
  "nombre": "Dra. López",
  "especialidad": "Medicina general",
  "username": "dra.lopez",
  "password": "ClaveSegura123!"
}
```

## Flujo de prueba rápido (curl)

```bash
# 1. Login como administrador
TOKEN_ADMIN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"CambiaEstaClave123!"}' | jq -r .token)

# 2. Crear un médico
curl -s -X POST http://localhost:3000/api/admin/medicos \
  -H "Authorization: Bearer $TOKEN_ADMIN" -H "Content-Type: application/json" \
  -d '{"nombre":"Dra. López","especialidad":"Medicina general","username":"dra.lopez","password":"Clave1234!"}'

# 3. El paciente pide una cita (usa el id del médico devuelto arriba)
curl -s -X POST http://localhost:3000/api/pacientes/citas \
  -H "Content-Type: application/json" \
  -d '{"nss":"12345678901","curp":"ABCD010101HDFXYZ09","nombre":"Juan Pérez","telefono":"4431234567","sintomas":"Fiebre","medicoId":"<ID_MEDICO>"}'

# 4. Login como médico y consultar su agenda del día
TOKEN_MEDICO=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"dra.lopez","password":"Clave1234!"}' | jq -r .token)

curl -s http://localhost:3000/api/medico/citas -H "Authorization: Bearer $TOKEN_MEDICO"

# 5. Liberar la cita al terminar
curl -s -X DELETE http://localhost:3000/api/medico/citas/<ID_CITA> \
  -H "Authorization: Bearer $TOKEN_MEDICO"
```

## Seguridad (versión 2)

| Implementación | Dónde está |
|---|---|
| Filtrado de entradas en el backend contra XSS, SQL/NoSQL injection e inyección de comandos (express-validator, listas blancas, máximo 10 KB) | `src/middleware/validators.js`, rutas en `src/routes/`, `server.js` |
| Cabeceras de seguridad (nosniff, X-Frame-Options, Referrer-Policy) | `src/middleware/cabeceras.js` |
| Filtrado de entradas en el front (mismas reglas + escape de HTML contra XSS) | `public/js/seguridad.js` y las 3 páginas demo |
| Rate limit parejo: 10 peticiones / 5 min por IP en toda la API | `src/middleware/rateLimiter.js`, `server.js` |
| CORS solo para orígenes localhost (cualquier puerto) | `src/middleware/corsConfig.js` |
| Timeout de 5 s para todas las peticiones: servidor (503), conexión (408) y front (AbortController) | `src/middleware/timeout.js`, `server.js`, `public/js/seguridad.js` |

El servidor escucha solo en `127.0.0.1` (`HOST` en `.env`). La ruta
`GET /api/prueba/lenta?ms=8000` existe solo fuera de producción y sirve para
demostrar el timeout.

## Notas de seguridad

- Cambia `JWT_SECRET` y `ADMIN_PASSWORD` en `.env` antes de desplegar.
- `.env` está en `.gitignore`; nunca lo subas a un repositorio.
- Las contraseñas de médicos y admin se guardan siempre con `bcrypt` (nunca en texto plano).
- Para producción, sustituye el almacenamiento en memoria (`src/data/store.js`) por una
  base de datos persistente.
