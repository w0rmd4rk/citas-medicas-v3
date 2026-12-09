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

> **Rate limiting:** como este endpoint no requiere autenticación, está protegido
> por `express-rate-limit` (por defecto: máx. 5 solicitudes cada 15 minutos por IP).
> Ajustable con `RATE_LIMIT_WINDOW_MIN` y `RATE_LIMIT_MAX` en `.env`. Al excederse,
> responde `429` con un mensaje de error.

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
  -d '{"username":"<ADMIN_USERNAME>","password":"<ADMIN_PASSWORD>"}' | jq -r .token)

# 2. Crear un médico
curl -s -X POST http://localhost:3000/api/admin/medicos \
  -H "Authorization: Bearer $TOKEN_ADMIN" -H "Content-Type: application/json" \
  -d '{"nombre":"Dra. López","especialidad":"General","username":"dra.lopez","password":"Clave123!"}'

# 3. El paciente pide una cita (usa el id del médico devuelto arriba)
curl -s -X POST http://localhost:3000/api/pacientes/citas \
  -H "Content-Type: application/json" \
  -d '{"nss":"12345678901","curp":"ABCD010101HDFXYZ09","nombre":"Juan Pérez","telefono":"4431234567","sintomas":"Fiebre","medicoId":"<ID_MEDICO>"}'

# 4. Login como médico y consultar su agenda del día
TOKEN_MEDICO=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"dra.lopez","password":"Clave123!"}' | jq -r .token)

curl -s http://localhost:3000/api/medico/citas -H "Authorization: Bearer $TOKEN_MEDICO"

# 5. Liberar la cita al terminar
curl -s -X DELETE http://localhost:3000/api/medico/citas/<ID_CITA> \
  -H "Authorization: Bearer $TOKEN_MEDICO"
```

## Notas de seguridad

- Cambia `JWT_SECRET` y `ADMIN_PASSWORD` en `.env` antes de desplegar.
- `.env` está en `.gitignore`; nunca lo subas a un repositorio.
- Las contraseñas de médicos y admin se guardan siempre con `bcrypt` (nunca en texto plano).
- Para producción, sustituye el almacenamiento en memoria (`src/data/store.js`) por una
  base de datos persistente.
