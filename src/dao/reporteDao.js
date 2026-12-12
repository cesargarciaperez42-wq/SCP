/**
 * DAO de Reportes operativos (RF-05, P-12).
 * Consultas agregadas sobre asistencia, incidencia y cobertura (sin tabla persistente).
 * Trazabilidad: Diseño de datos §§3.1, 3.2, 3.7; SRS §3.2.8.
 */
const { pool } = require('../db/connection');

async function getResumenFaltasRetardos({ desde, hasta, departamento, idTurno }, conn = pool) {
  const where = ['a.fecha BETWEEN ? AND ?'];
  const params = [desde, hasta];

  if (departamento && departamento !== 'Todos') {
    where.push('e.departamento = ?');
    params.push(departamento);
  }
  if (idTurno && idTurno !== 'Todos') {
    where.push('a.id_turno = ?');
    params.push(Number(idTurno));
  }

  const [rows] = await conn.query(
    `SELECT
       e.departamento,
       t.tipo AS turno,
       SUM(CASE WHEN a.estado = 'ASISTENCIA' THEN 1 ELSE 0 END) AS asistencias,
       SUM(CASE WHEN a.estado = 'RETARDO' THEN 1 ELSE 0 END) AS retardos,
       SUM(CASE WHEN a.estado = 'FALTA_JUSTIFICADA' THEN 1 ELSE 0 END) AS faltas_justificadas,
       SUM(CASE WHEN a.estado = 'FALTA_INJUSTIFICADA' THEN 1 ELSE 0 END) AS faltas_injustificadas
     FROM asistencia a
     INNER JOIN empleado e ON e.id_empleado = a.id_empleado
     INNER JOIN turno t ON t.id_turno = a.id_turno
     WHERE ${where.join(' AND ')}
     GROUP BY e.departamento, t.id_turno, t.tipo
     ORDER BY e.departamento ASC, t.id_turno ASC`,
    params
  );
  return rows;
}

async function getConcentradoIncidencias({ desde, hasta, departamento, idTurno }, conn = pool) {
  const where = ['i.fecha BETWEEN ? AND ?'];
  const params = [desde, hasta];

  if (departamento && departamento !== 'Todos') {
    where.push('e.departamento = ?');
    params.push(departamento);
  }
  if (idTurno && idTurno !== 'Todos') {
    where.push('e.id_turno = ?');
    params.push(Number(idTurno));
  }

  const [rows] = await conn.query(
    `SELECT
       i.fecha,
       e.numero_empleado,
       e.nombre AS empleado,
       e.departamento,
       t.tipo AS turno,
       i.tipo,
       i.descripcion
     FROM incidencia i
     INNER JOIN empleado e ON e.id_empleado = i.id_empleado
     INNER JOIN turno t ON t.id_turno = e.id_turno
     WHERE ${where.join(' AND ')}
     ORDER BY i.fecha DESC, i.id_incidencia DESC`,
    params
  );
  return rows;
}

async function getCoberturasTurno({ desde, hasta, departamento, idTurno }, conn = pool) {
  const where = ['c.fecha BETWEEN ? AND ?'];
  const params = [desde, hasta];

  if (departamento && departamento !== 'Todos') {
    where.push('ea.departamento = ?');
    params.push(departamento);
  }
  if (idTurno && idTurno !== 'Todos') {
    where.push('c.id_turno = ?');
    params.push(Number(idTurno));
  }

  const [rows] = await conn.query(
    `SELECT
       c.fecha,
       t.tipo AS turno,
       ea.departamento,
       CONCAT(ea.nombre, ' (', ea.numero_empleado, ')') AS empleado_ausente,
       CONCAT(es.nombre, ' (', es.numero_empleado, ')') AS sustituto,
       COALESCE(c.observacion, '—') AS observacion
     FROM cobertura c
     INNER JOIN turno t ON t.id_turno = c.id_turno
     INNER JOIN empleado ea ON ea.id_empleado = c.id_empleado_ausente
     INNER JOIN empleado es ON es.id_empleado = c.id_empleado
     WHERE ${where.join(' AND ')}
     ORDER BY c.fecha DESC, c.id_cobertura DESC`,
    params
  );
  return rows;
}

module.exports = {
  getResumenFaltasRetardos,
  getConcentradoIncidencias,
  getCoberturasTurno,
};
