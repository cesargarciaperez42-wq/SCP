/**
 * Servicio de Turnos y Tolerancias (RF-02.1, P-07).
 * Trazabilidad: SRS §3.2.4, Diseño UI §3.4.7, Diseño de datos §3.4.2.
 */
const turnoDao = require('../dao/turnoDao');
const logService = require('./logService');

function validarTurnoPayload({ hora_inicio, tolerancia_minutos }) {
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
  if (!hora_inicio || !timeRegex.test(String(hora_inicio).trim())) {
    const err = new Error('Ingrese una hora de inicio válida en formato 24 horas (HH:mm)');
    err.status = 400;
    throw err;
  }

  const rawTol = String(tolerancia_minutos ?? '').trim();
  const parsed = Number(rawTol);
  if (rawTol === '' || !Number.isInteger(parsed) || parsed < 0) {
    const err = new Error('Ingrese una tolerancia válida (número entero ≥ 0)');
    err.status = 400;
    throw err;
  }

  const horaNormalizada = String(hora_inicio).trim().length === 5
    ? `${String(hora_inicio).trim()}:00`
    : String(hora_inicio).trim();

  return { hora_inicio: horaNormalizada, tolerancia_minutos: parsed };
}

async function listarTurnos() {
  return turnoDao.findAll();
}

async function actualizarTurno(idTurno, payload, actor) {
  const existente = await turnoDao.findById(idTurno);
  if (!existente) {
    const err = new Error('Turno no encontrado');
    err.status = 404;
    throw err;
  }

  const validado = validarTurnoPayload(payload);
  await turnoDao.update(idTurno, validado);

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'ACTUALIZAR_TURNO',
    entidad: 'turno',
    id_registro: idTurno,
    detalle: `Turno ${existente.tipo} actualizado: inicio ${validado.hora_inicio}, tolerancia ${validado.tolerancia_minutos} min.`,
  });

  return turnoDao.findById(idTurno);
}

module.exports = {
  validarTurnoPayload,
  listarTurnos,
  actualizarTurno,
};
