const coberturaService = require('../services/coberturaService');

async function disponibles(req, res, next) {
  try {
    const lista = await coberturaService.listarDisponibles(req.user, req.query.fecha);
    res.json(lista);
  } catch (err) {
    next(err);
  }
}

async function asignar(req, res, next) {
  try {
    const result = await coberturaService.asignarCobertura(req.body || {}, req.user);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { disponibles, asignar };
