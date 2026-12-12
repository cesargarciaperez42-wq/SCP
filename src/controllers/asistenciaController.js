const asistenciaService = require('../services/asistenciaService');

async function dashboard(req, res, next) {
  try {
    const data = await asistenciaService.obtenerResumenDashboard();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function paseLista(req, res, next) {
  try {
    const data = await asistenciaService.obtenerPaseLista(req.user, req.query.fecha);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function registrar(req, res, next) {
  try {
    const result = await asistenciaService.registrarAsistencia(req.body || {}, req.user);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

async function corregir(req, res, next) {
  try {
    const result = await asistenciaService.corregirAsistencia(req.params.id, req.body || {}, req.user);
    res.json({ mensaje: 'Asistencia actualizada correctamente', asistencia: result });
  } catch (err) {
    next(err);
  }
}

module.exports = { dashboard, paseLista, registrar, corregir };
