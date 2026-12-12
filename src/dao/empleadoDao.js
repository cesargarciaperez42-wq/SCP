/**
 * DAO de Empleado (RF-01.1, RF-01.2, RF-01.3, RF-06).
 * Trazabilidad: Diseño de datos §§3.3, 3.4.1.
 */
const { pool } = require('../db/connection');

const BASE_SELECT = `
  SELECT
    e.id_empleado,
    e.numero_empleado,
    e.curp,
    e.nombre,
    e.fecha_nacimiento,
    e.fecha_ingreso,
    e.departamento,
    e.estado,
    e.usuario,
    e.rol,
    e.intentos_fallidos,
    e.id_turno,
    e.fecha_modificacion,
    t.tipo AS turno_tipo,
    t.hora_inicio AS turno_hora_inicio,
    t.tolerancia_minutos AS turno_tolerancia
  FROM empleado e
  INNER JOIN turno t ON t.id_turno = e.id_turno
`;

async function findByUsuarioWithAuth(usuario, conn = pool) {
  const [rows] = await conn.query(
    `SELECT e.*, t.tipo AS turno_tipo, t.hora_inicio AS turno_hora_inicio, t.tolerancia_minutos AS turno_tolerancia
     FROM empleado e
     INNER JOIN turno t ON t.id_turno = e.id_turno
     WHERE e.usuario = ?`,
    [usuario]
  );
  return rows[0] || null;
}

async function findById(idEmpleado, conn = pool) {
  const [rows] = await conn.query(`${BASE_SELECT} WHERE e.id_empleado = ?`, [idEmpleado]);
  return rows[0] || null;
}

async function findByNumeroEmpleado(numeroEmpleado, conn = pool) {
  const [rows] = await conn.query(
    'SELECT id_empleado FROM empleado WHERE numero_empleado = ?',
    [numeroEmpleado]
  );
  return rows[0] || null;
}

async function findByCurp(curp, conn = pool) {
  const [rows] = await conn.query(
    'SELECT id_empleado FROM empleado WHERE curp = ?',
    [curp]
  );
  return rows[0] || null;
}

async function findByUsuario(usuario, conn = pool) {
  const [rows] = await conn.query(
    'SELECT id_empleado FROM empleado WHERE usuario = ?',
    [usuario]
  );
  return rows[0] || null;
}

async function findAll({ buscar, idTurno, departamento, estado, page = 1, limit = 10 }, conn = pool) {
  const where = [];
  const params = [];

  if (buscar) {
    where.push('(e.nombre LIKE ? OR e.numero_empleado LIKE ?)');
    params.push(`%${buscar}%`, `%${buscar}%`);
  }
  if (idTurno) {
    where.push('e.id_turno = ?');
    params.push(Number(idTurno));
  }
  if (departamento) {
    where.push('e.departamento = ?');
    params.push(departamento);
  }
  if (estado && estado !== 'Todos') {
    where.push('e.estado = ?');
    params.push(estado);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (Math.max(1, Number(page)) - 1) * Number(limit);

  const [countRows] = await conn.query(
    `SELECT COUNT(*) AS total FROM empleado e ${whereSql}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await conn.query(
    `${BASE_SELECT} ${whereSql} ORDER BY e.estado ASC, e.numero_empleado ASC LIMIT ? OFFSET ?`,
    [...params, Number(limit), offset]
  );

  return { rows, total, page: Number(page), limit: Number(limit) };
}

async function findActivosByTurno(idTurno, conn = pool) {
  const [rows] = await conn.query(
    `${BASE_SELECT} WHERE e.id_turno = ? AND e.estado = 'Activo' ORDER BY e.numero_empleado ASC`,
    [idTurno]
  );
  return rows;
}

async function create(data, conn = pool) {
  const [result] = await conn.query(
    `INSERT INTO empleado
      (numero_empleado, curp, nombre, fecha_nacimiento, fecha_ingreso, departamento, estado, usuario, contrasena_hash, rol, intentos_fallidos, id_turno, fecha_modificacion)
     VALUES (?, ?, ?, ?, ?, ?, 'Activo', ?, ?, ?, 0, ?, NOW())`,
    [
      data.numero_empleado,
      data.curp,
      data.nombre,
      data.fecha_nacimiento || null,
      data.fecha_ingreso,
      data.departamento,
      data.usuario,
      data.contrasena_hash,
      data.rol,
      data.id_turno,
    ]
  );
  return result.insertId;
}

async function update(idEmpleado, data, conn = pool) {
  // RF-01.3: numero_empleado y curp son inmutables; no se incluyen en el UPDATE.
  const [result] = await conn.query(
    `UPDATE empleado
     SET nombre = ?, fecha_nacimiento = ?, fecha_ingreso = ?, departamento = ?, id_turno = ?, estado = ?, fecha_modificacion = NOW()
     WHERE id_empleado = ?`,
    [
      data.nombre,
      data.fecha_nacimiento || null,
      data.fecha_ingreso,
      data.departamento,
      data.id_turno,
      data.estado,
      idEmpleado,
    ]
  );
  return result.affectedRows > 0;
}

async function setEstado(idEmpleado, estado, conn = pool) {
  const [result] = await conn.query(
    'UPDATE empleado SET estado = ?, fecha_modificacion = NOW() WHERE id_empleado = ?',
    [estado, idEmpleado]
  );
  return result.affectedRows > 0;
}

async function setIntentosFallidos(idEmpleado, intentos, conn = pool) {
  await conn.query(
    'UPDATE empleado SET intentos_fallidos = ? WHERE id_empleado = ?',
    [intentos, idEmpleado]
  );
}

async function findDepartamentos(conn = pool) {
  const [rows] = await conn.query(
    'SELECT DISTINCT departamento FROM empleado ORDER BY departamento ASC'
  );
  return rows.map((r) => r.departamento);
}

module.exports = {
  findByUsuarioWithAuth,
  findById,
  findByNumeroEmpleado,
  findByCurp,
  findByUsuario,
  findAll,
  findActivosByTurno,
  create,
  update,
  setEstado,
  setIntentosFallidos,
  findDepartamentos,
};
