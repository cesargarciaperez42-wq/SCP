/**
 * Middleware centralizado de manejo de errores HTTP y MySQL (RNF-03).
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Errores de duplicidad SQL
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'El registro ya existe en la base de datos' });
  }

  const status = err.status || 500;
  const payload = {
    error: status >= 500 ? 'Error interno del servidor' : err.message,
  };

  if (err.fields) payload.fields = err.fields;
  if (err.code && status < 500) payload.code = err.code;
  if (err.estado_existente) payload.estado_existente = err.estado_existente;

  if (status >= 500) {
    console.error('[SCP Error]', err);
  }

  return res.status(status).json(payload);
}

module.exports = { errorHandler };
