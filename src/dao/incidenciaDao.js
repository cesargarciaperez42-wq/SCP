/**
 * DAO de Incidencia — Historial cronológico automático y de solo lectura (RF-04).
 * Trazabilidad: Diseño de datos §§3.3, 3.4.5.
 */
const { pool } = require('../db/connection');

async function findByEmpleado(idEmpleado, { tipo, limit } = {}, conn = pool) {
  const where = ['id_empleado = ?'];
  const params = [Number(idEmpleado)];

  if (tipo && tipo !== 'Todas') {
    where.push('tipo = ?');
    params.push(tipo);
  }

  let sql = `
    SELECT id_incidencia, id_empleado, fecha, tipo, origen, descripcion, id_asistencia, id_solicitud
    FROM incidencia
    WHERE ${where.join(' AND ')}
    ORDER BY fecha DESC, id_incidencia DESC
  `;
  if (limit) {
    sql += ' LIMIT ?';
    params.push(Number(limit));
  }

  const [rows] = await conn.query(sql, params);
  return rows;
}

async function create({ id_empleado, fecha, tipo, origen, descripcion, id_asistencia = null, id_solicitud = null }, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO incidencia (id_empleado, fecha, tipo, origen, descripcion, id_asistencia, id_solicitud)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id_empleado, fecha, tipo, origen, descripcion, id_asistencia, id_solicitud]
  );
  return result.insertId;
}

async function updateByAsistencia(idAsistencia, { tipo, origen, descripcion, id_solicitud = null }, conn = pool) {
  const [result] = await conn.query(
    `UPDATE incidencia
     SET tipo = ?, origen = ?, descripcion = ?, id_solicitud = COALESCE(?, id_solicitud)
     WHERE id_asistencia = ?`,
    [tipo, origen, descripcion, id_solicitud, idAsistencia]
  );
  return result.affectedRows > 0;
}

async function deleteByAsistencia(idAsistencia, conn = pool) {
  await conn.query('DELETE FROM incidencia WHERE id_asistencia = ?', [idAsistencia]);
}

module.exports = {
  findByEmpleado,
  create,
  updateByAsistencia,
  deleteByAsistencia,
};
