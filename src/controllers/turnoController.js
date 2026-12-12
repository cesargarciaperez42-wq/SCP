const turnoService = require('../services/turnoService');

async function listar(req, res, next) {
  try {
    const turnos = await turnoService.listarTurnos();
    res.json(turnos);
  } catch (err) {
    next(err);
  }
}

async function actualizar(req, res, next) {
  try {
    const turno = await turnoService.actualizarTurno(req.params.id, req.body || {}, req.user);
    res.json({ mensaje: 'Horario guardado correctamente', turno });
  } catch (err) {
    next(err);
  }
}

module.exports = { listar, actualizar };
