/**
 * Control de Acceso: autenticación con bcrypt, control de 5 intentos fallidos y JWT.
 * Trazabilidad: SRS §3.2.9 (RF-06), §3.3.2 (RNF-02), Diseño UI §3.4.1 (P-01), §3.6.
 */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const empleadoDao = require('../dao/empleadoDao');
const logService = require('./logService');

const MAX_INTENTOS_FALLIDOS = 5;

function createHttpError(status, message, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}

async function login(usuario, contrasena) {
  const userTrim = String(usuario || '').trim();
  const pass = String(contrasena || '');

  if (!userTrim || !pass) {
    throw createHttpError(400, 'Usuario o contraseña incorrectos');
  }

  const emp = await empleadoDao.findByUsuarioWithAuth(userTrim);
  if (!emp) {
    throw createHttpError(401, 'Usuario o contraseña incorrectos');
  }

  // Verificar cuenta inactiva o bloqueada por 5 intentos fallidos consecutivos (RF-06)
  if (emp.intentos_fallidos >= MAX_INTENTOS_FALLIDOS) {
    throw createHttpError(
      423,
      'Acceso bloqueado por 5 intentos fallidos consecutivos. Solicite apoyo al área de Recursos Humanos.',
      'ACCOUNT_LOCKED'
    );
  }

  if (emp.estado !== 'Activo') {
    throw createHttpError(401, 'Usuario o contraseña incorrectos');
  }

  const match = await bcrypt.compare(pass, emp.contrasena_hash);
  if (!match) {
    const nuevosIntentos = emp.intentos_fallidos + 1;
    await empleadoDao.setIntentosFallidos(emp.id_empleado, nuevosIntentos);

    if (nuevosIntentos >= MAX_INTENTOS_FALLIDOS) {
      await logService.registrar({
        id_usuario: emp.id_empleado,
        accion: 'BLOQUEO_CUENTA',
        entidad: 'empleado',
        id_registro: emp.id_empleado,
        detalle: `Cuenta bloqueada tras ${MAX_INTENTOS_FALLIDOS} intentos fallidos consecutivos.`,
      });
      throw createHttpError(
        423,
        'Acceso bloqueado por 5 intentos fallidos consecutivos. Solicite apoyo al área de Recursos Humanos.',
        'ACCOUNT_LOCKED'
      );
    }

    throw createHttpError(401, 'Usuario o contraseña incorrectos');
  }

  // Reiniciar contador de intentos fallidos al iniciar sesión correctamente
  if (emp.intentos_fallidos > 0) {
    await empleadoDao.setIntentosFallidos(emp.id_empleado, 0);
  }

  const payload = {
    id_empleado: emp.id_empleado,
    usuario: emp.usuario,
    rol: emp.rol,
    id_turno: emp.id_turno,
  };

  const token = jwt.sign(payload, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

  await logService.registrar({
    id_usuario: emp.id_empleado,
    accion: 'INICIO_SESION',
    entidad: 'empleado',
    id_registro: emp.id_empleado,
    detalle: `Inicio de sesión exitoso (${emp.rol}).`,
  });

  return {
    token,
    usuario: {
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
    },
  };
}

module.exports = {
  MAX_INTENTOS_FALLIDOS,
  login,
};
