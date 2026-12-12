const reporteService = require('../services/reporteService');

async function generar(req, res, next) {
  try {
    const data = await reporteService.generarReporte({
      tipo: req.query.tipo,
      desde: req.query.desde,
      hasta: req.query.hasta,
      departamento: req.query.departamento || 'Todos',
      idTurno: req.query.turno || 'Todos',
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function exportarPdf(req, res, next) {
  try {
    await reporteService.exportarPDF(
      {
        tipo: req.query.tipo,
        desde: req.query.desde,
        hasta: req.query.hasta,
        departamento: req.query.departamento || 'Todos',
        idTurno: req.query.turno || 'Todos',
      },
      res
    );
  } catch (err) {
    next(err);
  }
}

module.exports = { generar, exportarPdf };
