/**
 * DAO de Turno (RF-02.1).
 * Trazabilidad: Diseño Arquitectónico §2.2.3 (Repositorios DAO), Diseño de datos §3.4.2.
 */
const { pool } = require('../db/connection');

async function findAll(conn = pool) {
  const [rows] = await conn.query(
    'SELECT id_turno, tipo, hora_inicio, tolerancia_minutos FROM turno ORDER BY id_turno ASC'
  );
  return rows;
}

async function findById(idTurno, conn = pool) {
  const [rows] = await conn.query(
    'SELECT id_turno, tipo, hora_inicio, tolerancia_minutos FROM turno WHERE id_turno = ?',
    [idTurno]
  );
  return rows[0] || null;
}

async function update(idTurno, { hora_inicio, tolerancia_minutos }, conn = pool) {
  const [result] = await conn.query(
    'UPDATE turno SET hora_inicio = ?, tolerancia_minutos = ? WHERE id_turno = ?',
    [hora_inicio, tolerancia_minutos, idTurno]
  );
  return result.affectedRows > 0;
}

module.exports = {
  findAll,
  findById,
  update,
};
