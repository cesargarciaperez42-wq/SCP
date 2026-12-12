/**
 * Control de Cobertura: consulta de sustitutos disponibles y asignación de cobertura (RF-02.2, P-09).
 */
const { withTransaction } = require('../db/connection');
const coberturaDao = require('../dao/coberturaDao');
const asistenciaDao = require('../dao/asistenciaDao');
const logService = require('./logService');
const { getTodayISO } = require('../utils/dateUtils');

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

async function listarDisponibles(actor, fechaParam) {
  const fecha = fechaParam || getTodayISO();
  return coberturaDao.findDisponibles(actor.id_turno, fecha);
}

async function asignarCobertura({ id_asistencia, id_empleado_sustituto, observacion }, actor) {
  if (!id_empleado_sustituto) {
    throw httpError(400, 'Seleccione un empleado disponible');
  }

  const falta = await asistenciaDao.findById(id_asistencia);
  if (!falta) {
    throw httpError(404, 'Registro de falta no encontrado');
  }
  if (!['FALTA_INJUSTIFICADA', 'FALTA_JUSTIFICADA'].includes(falta.estado)) {
    throw httpError(400, 'Solo se puede asignar cobertura a un registro con estado de falta');
  }
  if (Number(falta.id_turno) !== Number(actor.id_turno)) {
    throw httpError(403, 'Solo puede asignar cobertura dentro de su turno');
  }

  const yaTiene = await coberturaDao.findByAsistencia(id_asistencia);
  if (yaTiene) {
    throw httpError(409, 'Esta falta ya tiene una cobertura asignada');
  }

  const disponibles = await coberturaDao.findDisponibles(falta.id_turno, falta.fecha);
  const valido = disponibles.find((d) => Number(d.id_empleado) === Number(id_empleado_sustituto));
  if (!valido) {
    throw httpError(400, 'El empleado seleccionado no se encuentra disponible para cubrir este turno');
  }

  return withTransaction(async (conn) => {
    const idCobertura = await coberturaDao.create(
      {
        id_empleado: valido.id_empleado,
        id_empleado_ausente: falta.id_empleado,
        id_asistencia: falta.id_asistencia,
        id_turno: falta.id_turno,
        fecha: falta.fecha,
        observacion: String(observacion || '').trim() || null,
      },
      conn
    );

    await logService.registrar(
      {
        id_usuario: actor.id_empleado,
        accion: 'ASIGNAR_COBERTURA',
        entidad: 'cobertura',
        id_registro: idCobertura,
        detalle: `Sustituto ${valido.numero_empleado} asignado a falta #${falta.id_asistencia} (${falta.fecha}).`,
      },
      conn
    );

    return {
      id_cobertura: idCobertura,
      mensaje: 'Cobertura asignada correctamente',
    };
  });
}

module.exports = {
  listarDisponibles,
  asignarCobertura,
};
