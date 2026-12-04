/*
 * [IMPLEMENTACION 2] Cabeceras de seguridad con helmet. Se registran antes que todo, asi que
 * TODAS las respuestas las llevan (paginas, JSON y errores).
 */
import helmet from 'helmet';

export const cabecerasSeguridad = helmet({
  // 1) Content Security Policy: el navegador solo carga y ejecuta lo que viene de
  //    nuestro propio servidor ('self'). Un <script> inyectado, un onclick="..." o un
  //    script de otro dominio NO se ejecutan, aunque lograran colarse en la pagina.
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"], // regla base para todo lo que no se diga abajo
      scriptSrc: ["'self'"], // JS solo de /js/*.js (nada en linea)
      scriptSrcAttr: ["'none'"], // prohibe onclick=, onerror=, etc.
      styleSrc: ["'self'"], // CSS solo de /css/*.css
      imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"], // fetch() solo a nuestra propia API
      objectSrc: ["'none'"], // sin <object>/<embed> (Flash, plugins)
      baseUri: ["'self'"], // evita que cambien la URL base con <base>
      formAction: ["'self'"], // los formularios solo se envian a nosotros
      frameAncestors: ["'none'"], // nadie puede meter la pagina en un iframe
    },
  },

  // 2) HSTS (Strict-Transport-Security): el navegador recuerda por 1 año que este
  //    sitio solo se usa con HTTPS y ya no intenta HTTP (evita downgrade / SSL stripping).
  //    Nota: el navegador solo la toma en cuenta cuando la recibe por HTTPS.
  strictTransportSecurity: {
    maxAge: 31536000, // 1 año en segundos
    includeSubDomains: true,
  },

  // 3) Frameguard (X-Frame-Options: DENY): la pagina no se puede mostrar dentro de un
  //    iframe de otro sitio -> evita clickjacking.
  xFrameOptions: { action: 'deny' },

  // 4) noSniff (X-Content-Type-Options: nosniff): el navegador respeta el Content-Type
  //    que mandamos y no "adivina" el tipo (un .txt subido no se ejecuta como script).
  xContentTypeOptions: true,

  // 5) Referrer-Policy: no-referrer -> al salir a otro sitio el navegador no envia
  //    la URL de donde venia (no se filtran rutas ni ids de nuestra app).
  referrerPolicy: { policy: 'no-referrer' },
});
