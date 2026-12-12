const empleadoService = require('../services/empleadoService');

async function listar(req, res, next) {
  try {
    const data = await empleadoService.listarEmpleados(
      {
        buscar: req.query.buscar,
        idTurno: req.query.turno,
        departamento: req.query.departamento,
        estado: req.query.estado,
        page: req.query.page || 1,
        limit: req.query.limit || 10,
      },
      req.user
    );
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function obtener(req, res, next) {
  try {
    const emp = await empleadoService.obtenerExpediente(req.params.id, req.user);
    res.json(emp);
  } catch (err) {
    next(err);
  }
}

async function miExpediente(req, res, next) {
  try {
    const data = await empleadoService.obtenerMiExpediente(req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

async function incidencias(req, res, next) {
  try {
    const lista = await empleadoService.obtenerIncidenciasEmpleado(
      req.params.id,
      { tipo: req.query.tipo },
      req.user
    );
    res.json(lista);
  } catch (err) {
    next(err);
  }
}

async function crear(req, res, next) {
  try {
    const creado = await empleadoService.crearEmpleado(req.body || {}, req.user);
    res.status(201).json({ mensaje: 'Expediente guardado correctamente', empleado: creado });
  } catch (err) {
    next(err);
  }
}

async function actualizar(req, res, next) {
  try {
    const actualizado = await empleadoService.actualizarEmpleado(req.params.id, req.body || {}, req.user);
    res.json({ mensaje: 'Expediente guardado correctamente', empleado: actualizado });
  } catch (err) {
    next(err);
  }
}

async function darDeBaja(req, res, next) {
  try {
    const actualizado = await empleadoService.darDeBajaEmpleado(req.params.id, req.user);
    res.json({ mensaje: 'Empleado dado de baja correctamente. Su historial se conservó.', empleado: actualizado });
  } catch (err) {
    next(err);
  }
}

async function desbloquear(req, res, next) {
  try {
    const actualizado = await empleadoService.desbloquearAcceso(req.params.id, req.user);
    res.json({ mensaje: 'Acceso desbloqueado correctamente', empleado: actualizado });
  } catch (err) {
    next(err);
  }
}

async function departamentos(req, res, next) {
  try {
    const lista = await empleadoService.listarDepartamentos();
    res.json(lista);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listar,
  obtener,
  miExpediente,
  incidencias,
  crear,
  actualizar,
  darDeBaja,
  desbloquear,
  departamentos,
};
