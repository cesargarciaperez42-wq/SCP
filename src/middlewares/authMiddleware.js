/**
 * Middleware de autenticación JWT por cookie HttpOnly (RF-06, RNF-02).
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const empleadoDao = require('../dao/empleadoDao');

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies && req.cookies.scp_token;
    if (!token) {
      return res.status(401).json({ error: 'Sesión no iniciada o expirada' });
    }

    const decoded = jwt.verify(token, env.jwt.secret);
    const emp = await empleadoDao.findById(decoded.id_empleado);
    if (!emp || emp.estado !== 'Activo' || Number(emp.intentos_fallidos) >= 5) {
      res.clearCookie('scp_token');
      return res.status(401).json({ error: 'Sesión inválida o cuenta inactiva' });
    }

    req.user = {
      id_empleado: emp.id_empleado,
      numero_empleado: emp.numero_empleado,
      nombre: emp.nombre,
      usuario: emp.usuario,
      rol: emp.rol,
      departamento: emp.departamento,
      id_turno: emp.id_turno,
      turno_tipo: emp.turno_tipo,
      turno_hora_inicio: emp.turno_hora_inicio,
      turno_tolerancia: emp.turno_tolerancia,
    };

    return next();
  } catch (err) {
    res.clearCookie('scp_token');
    return res.status(401).json({ error: 'Sesión no iniciada o expirada' });
  }
}

module.exports = { requireAuth };
