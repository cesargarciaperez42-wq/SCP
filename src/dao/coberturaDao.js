/**
 * DAO de Cobertura de turno (RF-02.2, P-09).
 * Trazabilidad: Diseño de datos §§3.3, 3.4.6.
 */
const { pool } = require('../db/connection');

/**
 * Lista empleados activos disponibles para sustituir en una fecha y turno dados:
 * - Activos y rol EMPLEADO
 * - No pertenecen al turno a cubrir
 * - No tienen asistencia, cobertura ni solicitud aprobada en esa fecha
 */
async function findDisponibles(idTurno, fecha, conn = pool) {
  const [rows] = await conn.query(
    `SELECT e.id_empleado, e.numero_empleado, e.nombre, e.departamento, t.tipo AS turno_tipo
     FROM empleado e
     INNER JOIN turno t ON t.id_turno = e.id_turno
     WHERE e.estado = 'Activo'
       AND e.rol = 'EMPLEADO'
       AND e.id_turno <> ?
       AND e.id_empleado NOT IN (
         SELECT a.id_empleado FROM asistencia a WHERE a.fecha = ?
       )
       AND e.id_empleado NOT IN (
         SELECT c.id_empleado FROM cobertura c WHERE c.fecha = ?
       )
       AND e.id_empleado NOT IN (
         SELECT s.id_empleado FROM solicitud s
         WHERE s.estado = 'APROBADA' AND ? BETWEEN s.fecha_inicio AND s.fecha_fin
       )
     ORDER BY e.nombre ASC`,
    [idTurno, fecha, fecha, fecha]
  );
  return rows;
}

async function findByAsistencia(idAsistencia, conn = pool) {
  const [rows] = await conn.query(
    'SELECT * FROM cobertura WHERE id_asistencia = ?',
    [idAsistencia]
  );
  return rows[0] || null;
}

async function create({ id_empleado, id_empleado_ausente, id_asistencia, id_turno, fecha, observacion }, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO cobertura (id_empleado, id_empleado_ausente, id_asistencia, id_turno, fecha, observacion)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id_empleado, id_empleado_ausente, id_asistencia, id_turno, fecha, observacion || null]
  );
  return result.insertId;
}

module.exports = {
  findDisponibles,
  findByAsistencia,
  create,
};
