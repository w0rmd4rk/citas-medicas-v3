/*
 * [IMPLEMENTACION 4] Timeout del lado del servidor.
 *
 * Si una peticion no se ha respondido en "ms" milisegundos, el servidor
 * contesta 503 y deja de esperar. Asi un endpoint lento o colgado no deja
 * al cliente esperando indefinidamente.
 */
function timeout(ms) {
  return (req, res, next) => {
    const temporizador = setTimeout(() => {
      req.timedout = true;
      if (!res.headersSent) {
        res.status(503).json({
          error: `Tiempo de espera agotado: el servidor no respondio en ${ms / 1000} segundos`,
        });
      }
    }, ms);

    // Si la respuesta termina antes (o el cliente se desconecta), se cancela el temporizador
    const limpiar = () => clearTimeout(temporizador);
    res.on('finish', limpiar);
    res.on('close', limpiar);

    next();
  };
}

module.exports = { timeout };
