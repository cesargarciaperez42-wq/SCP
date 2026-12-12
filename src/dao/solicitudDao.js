/**
 * DAO de Solicitud (RF-03).
 * Trazabilidad: Diseño de datos §§3.3, 3.4.4.
 */
const { pool } = require('../db/connection');

const BASE_SELECT = `
  SELECT
    s.id_solicitud,
    CONCAT('SOL-', LPAD(s.id_solicitud, 4, '0')) AS folio,
    s.id_empleado,
    e.numero_empleado,
    e.nombre AS empleado_nombre,
    e.departamento,
    e.id_turno,
    t.tipo AS turno_tipo,
    s.id_procesador,
    p.nombre AS procesador_nombre,
    s.fecha_solicitud,
    s.fecha_inicio,
    s.fecha_fin,
    s.motivo,
    s.tipo,
    s.estado
  FROM solicitud s
  INNER JOIN empleado e ON e.id_empleado = s.id_empleado
  INNER JOIN turno t ON t.id_turno = e.id_turno
  LEFT JOIN empleado p ON p.id_empleado = s.id_procesador
`;

async function findById(idSolicitud, conn = pool) {
  const [rows] = await conn.query(`${BASE_SELECT} WHERE s.id_solicitud = ?`, [idSolicitud]);
  return rows[0] || null;
}

async function findAll({ estado, idEmpleado, idTurno }, conn = pool) {
  const where = [];
  const params = [];

  if (estado && estado !== 'TODAS') {
    where.push('s.estado = ?');
    params.push(estado);
  }
  if (idEmpleado) {
    where.push('s.id_empleado = ?');
    params.push(Number(idEmpleado));
  }
  if (idTurno) {
    where.push('e.id_turno = ?');
    params.push(Number(idTurno));
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await conn.query(
    `${BASE_SELECT} ${whereSql} ORDER BY s.id_solicitud DESC`,
    params
  );
  return rows;
}

async function create({ id_empleado, fecha_solicitud, fecha_inicio, fecha_fin, motivo, tipo }, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO solicitud (id_empleado, fecha_solicitud, fecha_inicio, fecha_fin, motivo, tipo, estado)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDIENTE')`,
    [id_empleado, fecha_solicitud, fecha_inicio, fecha_fin, motivo, tipo]
  );
  return result.insertId;
}

async function resolver(idSolicitud, { estado, id_procesador }, conn = pool) {
  const [result] = await conn.query(
    'UPDATE solicitud SET estado = ?, id_procesador = ? WHERE id_solicitud = ? AND estado = \'PENDIENTE\'',
    [estado, id_procesador, idSolicitud]
  );
  return result.affectedRows > 0;
}

async function countPendientes(conn = pool) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS total FROM solicitud WHERE estado = 'PENDIENTE'`
  );
  return Number(rows[0].total);
}

module.exports = {
  findById,
  findAll,
  create,
  resolver,
  countPendientes,
};
