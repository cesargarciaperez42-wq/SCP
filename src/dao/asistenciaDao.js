/**
 * DAO de Asistencia (RF-02.2).
 * Trazabilidad: Diseño de datos §§3.3, 3.4.3.
 */
const { pool } = require('../db/connection');

async function findByEmpleadoAndFecha(idEmpleado, fecha, conn = pool) {
  const [rows] = await conn.query(
    'SELECT * FROM asistencia WHERE id_empleado = ? AND fecha = ?',
    [idEmpleado, fecha]
  );
  return rows[0] || null;
}

async function findById(idAsistencia, conn = pool) {
  const [rows] = await conn.query(
    'SELECT * FROM asistencia WHERE id_asistencia = ?',
    [idAsistencia]
  );
  return rows[0] || null;
}

async function findPaseListaByTurnoAndFecha(idTurno, fecha, conn = pool) {
  const [rows] = await conn.query(
    `SELECT
       e.id_empleado,
       e.numero_empleado,
       e.nombre,
       e.departamento,
       a.id_asistencia,
       a.hora_entrada,
       a.hora_salida,
       a.estado AS asistencia_estado,
       c.id_cobertura,
       c.observacion AS cobertura_observacion,
       es.numero_empleado AS sustituto_numero,
       es.nombre AS sustituto_nombre
     FROM empleado e
     LEFT JOIN asistencia a
       ON a.id_empleado = e.id_empleado AND a.fecha = ?
     LEFT JOIN cobertura c
       ON c.id_asistencia = a.id_asistencia
     LEFT JOIN empleado es
       ON es.id_empleado = c.id_empleado
     WHERE e.id_turno = ? AND e.estado = 'Activo' AND e.rol = 'EMPLEADO'
     ORDER BY e.numero_empleado ASC`,
    [fecha, idTurno]
  );
  return rows;
}

async function create({ id_empleado, id_turno, fecha, hora_entrada, estado }, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO asistencia (id_empleado, id_turno, fecha, hora_entrada, estado)
     VALUES (?, ?, ?, ?, ?)`,
    [id_empleado, id_turno, fecha, hora_entrada || null, estado]
  );
  return result.insertId;
}

async function update(idAsistencia, { hora_entrada, estado }, conn = pool) {
  const [result] = await conn.query(
    'UPDATE asistencia SET hora_entrada = ?, estado = ? WHERE id_asistencia = ?',
    [hora_entrada || null, estado, idAsistencia]
  );
  return result.affectedRows > 0;
}

/**
 * Busca faltas injustificadas de un empleado dentro de un rango de fechas
 * para reclasificarlas al aprobar una solicitud (RF-03).
 */
async function findFaltasInjustificadasEnRango(idEmpleado, fechaInicio, fechaFin, conn = pool) {
  const [rows] = await conn.query(
    `SELECT * FROM asistencia
     WHERE id_empleado = ?
       AND fecha BETWEEN ? AND ?
       AND estado = 'FALTA_INJUSTIFICADA'
     ORDER BY fecha ASC`,
    [idEmpleado, fechaInicio, fechaFin]
  );
  return rows;
}

async function reclasificarFaltaJustificada(idAsistencia, conn = pool) {
  await conn.query(
    `UPDATE asistencia SET estado = 'FALTA_JUSTIFICADA' WHERE id_asistencia = ?`,
    [idAsistencia]
  );
}

/**
 * Resumen diario por turno para el Panel principal de RR.HH. (P-02).
 */
async function getResumenDiarioPorTurno(fecha, conn = pool) {
  const [rows] = await conn.query(
    `SELECT
       t.id_turno,
       t.tipo AS turno,
       COUNT(DISTINCT CASE WHEN e.estado = 'Activo' AND e.rol = 'EMPLEADO' THEN e.id_empleado END) AS programados,
       COUNT(DISTINCT CASE WHEN a.estado = 'ASISTENCIA' THEN a.id_asistencia END) AS asistencias,
       COUNT(DISTINCT CASE WHEN a.estado = 'RETARDO' THEN a.id_asistencia END) AS retardos,
       COUNT(DISTINCT CASE WHEN a.estado IN ('FALTA_INJUSTIFICADA', 'FALTA_JUSTIFICADA') THEN a.id_asistencia END) AS faltas,
       COUNT(DISTINCT a.id_asistencia) AS registrados
     FROM turno t
     LEFT JOIN empleado e ON e.id_turno = t.id_turno
     LEFT JOIN asistencia a ON a.id_empleado = e.id_empleado AND a.fecha = ?
     GROUP BY t.id_turno, t.tipo
     ORDER BY t.id_turno ASC`,
    [fecha]
  );
  return rows;
}

module.exports = {
  findByEmpleadoAndFecha,
  findById,
  findPaseListaByTurnoAndFecha,
  create,
  update,
  findFaltasInjustificadasEnRango,
  reclasificarFaltaJustificada,
  getResumenDiarioPorTurno,
};
