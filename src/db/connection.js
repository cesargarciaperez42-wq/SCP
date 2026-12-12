/**
 * Gestor de conexión a MySQL/MariaDB con pool y soporte transaccional InnoDB.
 * Trazabilidad: Diseño Arquitectónico §2.2.3 (Gestor de conexión), RNF-01, RNF-03.
 */
const mysql = require('mysql2/promise');
const env = require('../config/env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 25, // Soporta >= 20 usuarios simultáneos (RNF-01)
  queueLimit: 0,
  dateStrings: true, // Devuelve DATE/TIME/DATETIME como texto ISO para evitar desfases de zona horaria
  allowPublicKeyRetrieval: true, // Compatibilidad con caching_sha2_password en MySQL 8.4 local
  // Bases en la nube (TiDB Cloud, etc.) exigen conexión segura: poner DB_SSL=true
  ...(process.env.DB_SSL === 'true'
    ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }
    : {}),
});

/**
 * Ejecuta un callback dentro de una transacción InnoDB (RNF-03 / Diseño Arq. §2.2.7).
 */
async function withTransaction(callback) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  pool,
  withTransaction,
};
