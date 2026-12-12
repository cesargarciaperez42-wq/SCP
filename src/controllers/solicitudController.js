const solicitudService = require('../services/solicitudService');

async function listar(req, res, next) {
  try {
    const lista = await solicitudService.listarSolicitudes(
      {
        estado: req.query.estado,
        idEmpleado: req.query.id_empleado,
      },
      req.user
    );
    res.json(lista);
  } catch (err) {
    next(err);
  }
}

async function crear(req, res, next) {
  try {
    const sol = await solicitudService.crearSolicitud(req.body || {}, req.user);
    res.status(201).json({ mensaje: 'Solicitud enviada correctamente', solicitud: sol });
  } catch (err) {
    next(err);
  }
}

async function resolver(req, res, next) {
  try {
    const { decision } = req.body || {};
    const result = await solicitudService.resolverSolicitud(req.params.id, decision, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { listar, crear, resolver };
