/*
 * [IMPLEMENTACION 1] Refuerzo: cabeceras de seguridad en todas las respuestas.
 *   nosniff         -> el navegador no "adivina" el tipo: un JSON nunca se ejecuta como script
 *   X-Frame-Options -> nadie puede meter nuestras paginas en un iframe (clickjacking)
 *   Referrer-Policy -> no se filtra la URL a otros sitios
 */
function cabecerasSeguridad(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
}

module.exports = { cabecerasSeguridad };
