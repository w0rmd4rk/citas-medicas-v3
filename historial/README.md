# Historial: de dónde viene la V3

La V3 (raíz de este repo) es la tercera iteración de una API de citas médicas hecha en la materia *Seguridad de Software* (Instituto Tecnológico de Morelia, 2026). Cada versión corrige las debilidades de la anterior.

| Versión | Qué es | Dónde está |
|---------|--------|------------|
| `1.0.0` | **V1**: Node.js + Express, JWT, datos en memoria. Roles, agenda por bloques de 1 hora, CRUD del administrador | [v1-basico/](v1-basico/) |
| `2.0.0` | **V2**: validación con listas blancas, rate limit, CORS y timeout. Defensa contra XSS, inyecciones y asignación masiva | [v2-seguridad/](v2-seguridad/) |
| `3.0.0` | **V3**: TypeScript, Zod, helmet, JWT con sesiones y SQLite | Primera versión de la raíz del repo |
| `3.1.0` | **V3 + CI/CD**: pruebas, GitHub Actions y despliegue en Render | Raíz del repo (versión actual) |

Versionado semántico: el primer número cambia con un rediseño que rompe compatibilidad, el segundo al agregar funciones sin romper nada, y el tercero en correcciones pequeñas.

## Evolución

| Tema | V1 | V2 | V3 |
|------|----|----|----|
| Validación | Mínima | express-validator con listas blancas | Zod (`strictObject`, mismas listas blancas) |
| Rate limit | 5 / 15 min solo en el endpoint público | 10 / 5 min en toda la API | Igual que V2 |
| Cabeceras | — | 3 manuales | helmet: CSP, HSTS, frameguard, noSniff, Referrer-Policy |
| Datos | Memoria | Memoria | SQLite con sentencias preparadas |
| Sesión | JWT de 30 min | JWT de 30 min | JWT + tabla de sesiones (logout y revocación reales, máx. 3 por usuario) |
| Paciente | Sin cuenta | Sin cuenta | Con cuenta; sus datos salen del token |
| Contraseñas | bcrypt | bcrypt (10 rondas) | bcrypt (12 rondas) |
| Secretos | `.env` | `.env` con valores por defecto débiles si falta | El servidor no arranca sin un `JWT_SECRET` fuerte |

Los `.env` reales no se incluyen; cada versión trae su `.env.example`.
