/**
 * Control de Solicitudes: captura de permisos y vacaciones, aprobación/rechazo
 * y reclasificación automática de faltas coincidentes (RF-03 + RF-04).
 * Trazabilidad: SRS §§3.2.6-3.2.7, UML §2.4, Diseño UI P-10 y P-11.
 */
const { withTransaction } = require('../db/connection');
const solicitudDao = require('../dao/solicitudDao');
const empleadoDao = require('../dao/empleadoDao');
const asistenciaDao = require('../dao/asistenciaDao');
const incidenciaDao = require('../dao/incidenciaDao');
const logService = require('./logService');
const { getTodayISO, formatDateDMY } = require('../utils/dateUtils');

const TIPOS_SOLICITUD = [
  'Permiso con goce de sueldo',
  'Permiso sin goce de sueldo',
  'Vacaciones',
];

function httpError(status, message, fields) {
  const err = new Error(message);
  err.status = status;
  if (fields) err.fields = fields;
  return err;
}

function validarFechasSolicitud(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) {
    throw httpError(400, 'Complete todos los campos obligatorios');
  }
  if (String(fechaFin) < String(fechaInicio)) {
    throw httpError(400, 'La fecha de fin no puede ser anterior a la fecha de inicio', {
      fecha_fin: 'La fecha de fin no puede ser anterior a la fecha de inicio',
    });
  }
}

async function listarSolicitudes(filtros, actor) {
  const query = { ...filtros };
  if (actor.rol === 'EMPLEADO') {
    query.idEmpleado = actor.id_empleado;
  } else if (actor.rol === 'SUPERVISOR') {
    query.idTurno = actor.id_turno;
  }
  return solicitudDao.findAll(query);
}

async function crearSolicitud(payload, actor) {
  let idEmpleado = actor.id_empleado;
  if (actor.rol === 'SUPERVISOR' && payload.id_empleado) {
    const emp = await empleadoDao.findById(payload.id_empleado);
    if (!emp || emp.estado !== 'Activo') {
      throw httpError(404, 'Empleado solicitante no encontrado');
    }
    if (Number(emp.id_turno) !== Number(actor.id_turno)) {
      throw httpError(403, 'Solo puede capturar solicitudes para empleados de su turno');
    }
    idEmpleado = emp.id_empleado;
  }

  const tipo = String(payload.tipo || '').trim();
  const fecha_inicio = String(payload.fecha_inicio || '').trim();
  const fecha_fin = String(payload.fecha_fin || '').trim();
  const motivo = String(payload.motivo || '').trim();

  const faltantes = {};
  if (!tipo || !TIPOS_SOLICITUD.includes(tipo)) faltantes.tipo = 'Seleccione un tipo de solicitud válido';
  if (!fecha_inicio) faltantes.fecha_inicio = 'Este campo es obligatorio';
  if (!fecha_fin) faltantes.fecha_fin = 'Este campo es obligatorio';
  if (!motivo) faltantes.motivo = 'Este campo es obligatorio';

  if (Object.keys(faltantes).length > 0) {
    throw httpError(400, 'Complete todos los campos obligatorios', faltantes);
  }

  validarFechasSolicitud(fecha_inicio, fecha_fin);

  const idSolicitud = await solicitudDao.create({
    id_empleado: idEmpleado,
    fecha_solicitud: getTodayISO(),
    fecha_inicio,
    fecha_fin,
    motivo,
    tipo,
  });

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'CREAR_SOLICITUD',
    entidad: 'solicitud',
    id_registro: idSolicitud,
    detalle: `Solicitud ${tipo} del ${fecha_inicio} al ${fecha_fin} para empleado #${idEmpleado}.`,
  });

  return solicitudDao.findById(idSolicitud);
}

/**
 * Aprueba o rechaza una solicitud pendiente.
 * Si se aprueba y coincide con falta(s) injustificada(s), las reclasifica a Falta justificada (RF-03).
 */
async function resolverSolicitud(idSolicitud, decision, actor) {
  const estadoFinal = String(decision || '').trim().toUpperCase();
  if (!['APROBADA', 'RECHAZADA'].includes(estadoFinal)) {
    throw httpError(400, 'Decisión inválida; debe ser APROBADA o RECHAZADA');
  }

  const sol = await solicitudDao.findById(idSolicitud);
  if (!sol) {
    throw httpError(404, 'Solicitud no encontrada');
  }
  if (sol.estado !== 'PENDIENTE') {
    throw httpError(409, 'Esta solicitud ya fue procesada anteriormente');
  }
  if (actor.rol === 'SUPERVISOR' && Number(sol.id_turno) !== Number(actor.id_turno)) {
    throw httpError(403, 'Solo puede procesar solicitudes de empleados de su turno');
  }

  return withTransaction(async (conn) => {
    await solicitudDao.resolver(
      idSolicitud,
      { estado: estadoFinal, id_procesador: actor.id_empleado },
      conn
    );

    const faltasReclasificadas = [];

    if (estadoFinal === 'APROBADA') {
      // Buscar faltas injustificadas coincidentes en el rango [fecha_inicio, fecha_fin] (RF-03)
      const faltas = await asistenciaDao.findFaltasInjustificadasEnRango(
        sol.id_empleado,
        sol.fecha_inicio,
        sol.fecha_fin,
        conn
      );

      for (const falta of faltas) {
        await asistenciaDao.reclasificarFaltaJustificada(falta.id_asistencia, conn);
        const updated = await incidenciaDao.updateByAsistencia(
          falta.id_asistencia,
          {
            tipo: 'Falta justificada',
            origen: 'Solicitud aprobada',
            descripcion: `Reclasificada a partir de la solicitud ${sol.folio}`,
            id_solicitud: sol.id_solicitud,
          },
          conn
        );
        if (!updated) {
          await incidenciaDao.create(
            {
              id_empleado: sol.id_empleado,
              fecha: falta.fecha,
              tipo: 'Falta justificada',
              origen: 'Solicitud aprobada',
              descripcion: `Reclasificada a partir de la solicitud ${sol.folio}`,
              id_asistencia: falta.id_asistencia,
              id_solicitud: sol.id_solicitud,
            },
            conn
          );
        }
        faltasReclasificadas.push(falta.fecha);
      }

      // Si no había falta previa en ese periodo, registrar la incidencia de Permiso/Vacaciones (RF-04)
      if (faltas.length === 0) {
        await incidenciaDao.create(
          {
            id_empleado: sol.id_empleado,
            fecha: sol.fecha_inicio,
            tipo: 'Permiso',
            origen: 'Solicitud aprobada',
            descripcion: `${sol.tipo} (${formatDateDMY(sol.fecha_inicio)} – ${formatDateDMY(sol.fecha_fin)}) · ${sol.motivo}`,
            id_solicitud: sol.id_solicitud,
          },
          conn
        );
      }
    } else {
      // RF-04: Registrar evento de solicitud rechazada en historial cronológico
      await incidenciaDao.create(
        {
          id_empleado: sol.id_empleado,
          fecha: sol.fecha_inicio,
          tipo: 'Permiso',
          origen: 'Solicitud rechazada',
          descripcion: `${sol.tipo} rechazada (${sol.folio}) · ${sol.motivo}`,
          id_solicitud: sol.id_solicitud,
        },
        conn
      );
    }

    await logService.registrar(
      {
        id_usuario: actor.id_empleado,
        accion: estadoFinal === 'APROBADA' ? 'APROBAR_SOLICITUD' : 'RECHAZAR_SOLICITUD',
        entidad: 'solicitud',
        id_registro: sol.id_solicitud,
        detalle: `Solicitud ${sol.folio} marcada como ${estadoFinal}. Faltas reclasificadas: ${faltasReclasificadas.length}.`,
      },
      conn
    );

    let mensaje = estadoFinal === 'APROBADA'
      ? `Solicitud ${sol.folio} aprobada correctamente.`
      : `Solicitud ${sol.folio} rechazada.`;

    if (faltasReclasificadas.length === 1) {
      mensaje = `Solicitud aprobada. La falta del ${formatDateDMY(faltasReclasificadas[0])} se reclasificó como justificada.`;
    } else if (faltasReclasificadas.length > 1) {
      const fechasTxt = faltasReclasificadas.map(formatDateDMY).join(', ');
      mensaje = `Solicitud aprobada. Las faltas de ${fechasTxt} se reclasificaron como justificadas.`;
    }

    const actualizada = await solicitudDao.findById(idSolicitud, conn);
    return { solicitud: actualizada, faltas_reclasificadas: faltasReclasificadas, mensaje };
  });
}

module.exports = {
  TIPOS_SOLICITUD,
  validarFechasSolicitud,
  listarSolicitudes,
  crearSolicitud,
  resolverSolicitud,
};
