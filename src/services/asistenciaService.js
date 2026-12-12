/**
 * Control de Asistencia: pase de lista diario, cálculo automático de estado, anti-duplicado,
 * generación automática de incidencias (RF-04) y corrección auditada (P-08).
 * Trazabilidad: SRS §3.2.5 (RF-02.2), §3.2.7 (RF-04), UML §§2.4, 2.6, Diseño UI P-02, P-08.
 */
const { withTransaction } = require('../db/connection');
const asistenciaDao = require('../dao/asistenciaDao');
const empleadoDao = require('../dao/empleadoDao');
const turnoDao = require('../dao/turnoDao');
const incidenciaDao = require('../dao/incidenciaDao');
const solicitudDao = require('../dao/solicitudDao');
const logService = require('./logService');
const { getTodayISO, getNowTime24, formatTimeHM, calcularEstadoAsistencia } = require('../utils/dateUtils');

const ETIQUETA_ESTADO = {
  ASISTENCIA: 'Asistencia',
  RETARDO: 'Retardo',
  FALTA_INJUSTIFICADA: 'Falta injustificada',
  FALTA_JUSTIFICADA: 'Falta justificada',
};

function httpError(status, message, extra = {}) {
  const err = new Error(message);
  err.status = status;
  Object.assign(err, extra);
  return err;
}

async function obtenerPaseLista(actor, fechaParam) {
  const fecha = fechaParam || getTodayISO();
  const turno = await turnoDao.findById(actor.id_turno);
  const empleados = await asistenciaDao.findPaseListaByTurnoAndFecha(actor.id_turno, fecha);

  const contadores = {
    asistencias: 0,
    retardos: 0,
    faltas: 0,
    sin_registrar: 0,
  };

  for (const row of empleados) {
    if (!row.asistencia_estado) contadores.sin_registrar += 1;
    else if (row.asistencia_estado === 'ASISTENCIA') contadores.asistencias += 1;
    else if (row.asistencia_estado === 'RETARDO') contadores.retardos += 1;
    else contadores.faltas += 1;
  }

  return {
    fecha,
    hora_actual: formatTimeHM(getNowTime24()),
    turno,
    empleados,
    contadores,
  };
}

/**
 * Registra la entrada o falta diaria de un empleado (RF-02.2 + RF-04 en transacción InnoDB).
 */
async function registrarAsistencia({ id_empleado, no_asistio = false, hora_entrada = null, fecha = null }, actor) {
  const fechaRegistro = fecha || getTodayISO();
  const emp = await empleadoDao.findById(id_empleado);
  if (!emp || emp.estado !== 'Activo') {
    throw httpError(404, 'Empleado activo no encontrado');
  }
  if (Number(emp.id_turno) !== Number(actor.id_turno)) {
    throw httpError(403, 'Solo puede registrar asistencia de empleados de su turno asignado');
  }

  const turno = await turnoDao.findById(emp.id_turno);

  // RF-02.2: Rechazar doble registro en el mismo día mostrando el estado ya guardado
  const yaRegistrada = await asistenciaDao.findByEmpleadoAndFecha(emp.id_empleado, fechaRegistro);
  if (yaRegistrada) {
    const label = ETIQUETA_ESTADO[yaRegistrada.estado] || yaRegistrada.estado;
    const horaTxt = yaRegistrada.hora_entrada ? ` (${formatTimeHM(yaRegistrada.hora_entrada)})` : '';
    throw httpError(
      409,
      `La asistencia de este empleado ya fue registrada hoy: ${label}${horaTxt}`,
      { estado_existente: yaRegistrada.estado }
    );
  }

  const horaFinal = no_asistio ? null : (hora_entrada || getNowTime24());
  const estado = calcularEstadoAsistencia(turno.hora_inicio, turno.tolerancia_minutos, horaFinal);

  return withTransaction(async (conn) => {
    const idAsistencia = await asistenciaDao.create(
      {
        id_empleado: emp.id_empleado,
        id_turno: emp.id_turno,
        fecha: fechaRegistro,
        hora_entrada: horaFinal,
        estado,
      },
      conn
    );

    // RF-04: Generación automática de incidencia para Retardo o Falta
    if (estado === 'RETARDO') {
      await incidenciaDao.create(
        {
          id_empleado: emp.id_empleado,
          fecha: fechaRegistro,
          tipo: 'Retardo',
          origen: 'Pase de lista',
          descripcion: `Entrada ${formatTimeHM(horaFinal)} (tolerancia: ${turno.tolerancia_minutos} min)`,
          id_asistencia: idAsistencia,
        },
        conn
      );
    } else if (estado === 'FALTA_INJUSTIFICADA') {
      await incidenciaDao.create(
        {
          id_empleado: emp.id_empleado,
          fecha: fechaRegistro,
          tipo: 'Falta injustificada',
          origen: 'Pase de lista',
          descripcion: 'Sin registro de entrada',
          id_asistencia: idAsistencia,
        },
        conn
      );
    }

    await logService.registrar(
      {
        id_usuario: actor.id_empleado,
        accion: 'REGISTRAR_ASISTENCIA',
        entidad: 'asistencia',
        id_registro: idAsistencia,
        detalle: `Asistencia de ${emp.numero_empleado} (${fechaRegistro}): ${estado}.`,
      },
      conn
    );

    return {
      id_asistencia: idAsistencia,
      id_empleado: emp.id_empleado,
      fecha: fechaRegistro,
      hora_entrada: horaFinal,
      estado,
    };
  });
}

/**
 * Corrección auditada de un registro de asistencia del día (P-08: botón "Corregir").
 */
async function corregirAsistencia(idAsistencia, { no_asistio = false, hora_entrada = null }, actor) {
  const actual = await asistenciaDao.findById(idAsistencia);
  if (!actual) {
    throw httpError(404, 'Registro de asistencia no encontrado');
  }
  if (Number(actual.id_turno) !== Number(actor.id_turno)) {
    throw httpError(403, 'Solo puede corregir registros de su turno asignado');
  }

  const turno = await turnoDao.findById(actual.id_turno);
  const horaFinal = no_asistio ? null : (hora_entrada || getNowTime24());
  const nuevoEstado = calcularEstadoAsistencia(turno.hora_inicio, turno.tolerancia_minutos, horaFinal);

  return withTransaction(async (conn) => {
    await asistenciaDao.update(idAsistencia, { hora_entrada: horaFinal, estado: nuevoEstado }, conn);

    // Sincronizar incidencia automática ligada a esta asistencia
    await incidenciaDao.deleteByAsistencia(idAsistencia, conn);
    if (nuevoEstado === 'RETARDO') {
      await incidenciaDao.create(
        {
          id_empleado: actual.id_empleado,
          fecha: actual.fecha,
          tipo: 'Retardo',
          origen: 'Pase de lista',
          descripcion: `Entrada corregida ${formatTimeHM(horaFinal)} (tolerancia: ${turno.tolerancia_minutos} min)`,
          id_asistencia: idAsistencia,
        },
        conn
      );
    } else if (nuevoEstado === 'FALTA_INJUSTIFICADA') {
      await incidenciaDao.create(
        {
          id_empleado: actual.id_empleado,
          fecha: actual.fecha,
          tipo: 'Falta injustificada',
          origen: 'Pase de lista',
          descripcion: 'Sin registro de entrada (corregido en pase de lista)',
          id_asistencia: idAsistencia,
        },
        conn
      );
    }

    await logService.registrar(
      {
        id_usuario: actor.id_empleado,
        accion: 'CORREGIR_ASISTENCIA',
        entidad: 'asistencia',
        id_registro: idAsistencia,
        detalle: `Corrección de asistencia #${idAsistencia}: ${actual.estado} -> ${nuevoEstado}.`,
      },
      conn
    );

    return {
      id_asistencia: Number(idAsistencia),
      hora_entrada: horaFinal,
      estado: nuevoEstado,
    };
  });
}

/**
 * Datos para P-02 Panel principal de RR.HH.
 */
async function obtenerResumenDashboard() {
  const fecha = getTodayISO();
  const porTurnoRaw = await asistenciaDao.getResumenDiarioPorTurno(fecha);
  const solicitudesPendientesLista = await solicitudDao.findAll({ estado: 'PENDIENTE' });

  let totalAsistencias = 0;
  let totalRetardos = 0;
  let totalFaltas = 0;

  const porTurno = porTurnoRaw.map((t) => {
    const programados = Number(t.programados);
    const asistencias = Number(t.asistencias);
    const retardos = Number(t.retardos);
    const faltas = Number(t.faltas);
    const registrados = Number(t.registrados);

    totalAsistencias += asistencias;
    totalRetardos += retardos;
    totalFaltas += faltas;

    let estado_pase = 'Por iniciar';
    if (programados > 0 && registrados >= programados) estado_pase = 'Pase de lista cerrado';
    else if (registrados > 0) estado_pase = 'En progreso';

    return {
      id_turno: t.id_turno,
      turno: t.turno,
      programados,
      asistencias,
      retardos,
      faltas,
      estado_pase,
    };
  });

  return {
    fecha,
    hora_actual: formatTimeHM(getNowTime24()),
    totales: {
      asistencias: totalAsistencias,
      retardos: totalRetardos,
      faltas: totalFaltas,
      solicitudes_pendientes: solicitudesPendientesLista.length,
    },
    por_turno: porTurno,
    solicitudes_pendientes: solicitudesPendientesLista.slice(0, 5),
  };
}

module.exports = {
  obtenerPaseLista,
  registrarAsistencia,
  corregirAsistencia,
  obtenerResumenDashboard,
};
