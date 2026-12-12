/**
 * Servicio de Log de Actividad (RNF-02).
 */
const logDao = require('../dao/logDao');

async function registrar(entry, conn) {
  try {
    await logDao.create(entry, conn);
  } catch (err) {
    console.error('[LogActividad] Error al registrar log:', err.message);
  }
}

module.exports = { registrar };
