/**
 * DAO de Log de Actividad para operaciones críticas (RNF-02).
 */
const { pool } = require('../db/connection');

async function create({ id_usuario = null, accion, entidad, id_registro = null, detalle }, conn = pool) {
  await conn.query(
    `INSERT INTO log_actividad (id_usuario, accion, entidad, id_registro, detalle, fecha_hora)
     VALUES (?, ?, ?, ?, ?, NOW())`,
    [id_usuario, accion, entidad, id_registro ? String(id_registro) : null, detalle]
  );
}

module.exports = {
  create,
};
