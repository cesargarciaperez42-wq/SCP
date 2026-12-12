/**
 * Control de Empleados: alta, consulta por rol, edición (campos inmutables), baja lógica y desbloqueo.
 * Trazabilidad: SRS §§3.2.1-3.2.3 (RF-01.1, RF-01.2, RF-01.3), §3.2.9 (RF-06), Diseño UI P-03/P-04/P-05/P-13.
 */
const bcrypt = require('bcryptjs');
const empleadoDao = require('../dao/empleadoDao');
const incidenciaDao = require('../dao/incidenciaDao');
const solicitudDao = require('../dao/solicitudDao');
const logService = require('./logService');
const { calcularAntiguedad } = require('../utils/dateUtils');

const CURP_REGEX = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;
const ROLES_VALIDOS = ['RRHH', 'SUPERVISOR', 'EMPLEADO'];
const ESTADOS_VALIDOS = ['Activo', 'Inactivo'];

function httpError(status, message, fields) {
  const err = new Error(message);
  err.status = status;
  if (fields) err.fields = fields;
  return err;
}

/**
 * Verifica si el actor autenticado tiene permiso para consultar el expediente objetivo (RF-01.2 / RF-06).
 */
function verificarAlcanceExpediente(actor, empleadoObjetivo) {
  if (actor.rol === 'RRHH') return true;
  if (actor.rol === 'SUPERVISOR') {
    return Number(empleadoObjetivo.id_turno) === Number(actor.id_turno);
  }
  if (actor.rol === 'EMPLEADO') {
    return Number(empleadoObjetivo.id_empleado) === Number(actor.id_empleado);
  }
  return false;
}

function enriquecerExpediente(emp) {
  if (!emp) return null;
  const antiguedad = calcularAntiguedad(emp.fecha_ingreso);
  return {
    ...emp,
    antiguedad_texto: antiguedad.texto,
    antiguedad_anios: antiguedad.anios,
    antiguedad_meses: antiguedad.meses,
    cuenta_bloqueada: Number(emp.intentos_fallidos) >= 5,
  };
}

async function listarEmpleados(filtros, actor) {
  const query = { ...filtros };
  // El Supervisor solo puede consultar empleados de su turno asignado (RF-01.2)
  if (actor.rol === 'SUPERVISOR') {
    query.idTurno = actor.id_turno;
  }
  const result = await empleadoDao.findAll(query);
  return {
    ...result,
    rows: result.rows.map(enriquecerExpediente),
  };
}

async function obtenerExpediente(idEmpleado, actor) {
  const emp = await empleadoDao.findById(idEmpleado);
  if (!emp) {
    throw httpError(404, 'Empleado no encontrado');
  }
  if (!verificarAlcanceExpediente(actor, emp)) {
    throw httpError(403, 'No tiene permisos para consultar este expediente');
  }
  return enriquecerExpediente(emp);
}

async function obtenerIncidenciasEmpleado(idEmpleado, filtros, actor) {
  const emp = await empleadoDao.findById(idEmpleado);
  if (!emp) {
    throw httpError(404, 'Empleado no encontrado');
  }
  if (!verificarAlcanceExpediente(actor, emp)) {
    throw httpError(403, 'No tiene permisos para consultar este expediente');
  }
  return incidenciaDao.findByEmpleado(idEmpleado, filtros);
}

async function obtenerMiExpediente(actor) {
  const emp = await obtenerExpediente(actor.id_empleado, actor);
  const incidencias = await incidenciaDao.findByEmpleado(actor.id_empleado, { limit: 15 });
  const solicitudes = await solicitudDao.findAll({ idEmpleado: actor.id_empleado });
  return { empleado: emp, incidencias, solicitudes };
}

async function crearEmpleado(payload, actor) {
  const numero_empleado = String(payload.numero_empleado || '').trim().toUpperCase();
  const curp = String(payload.curp || '').trim().toUpperCase();
  const nombre = String(payload.nombre || '').trim();
  const fecha_nacimiento = payload.fecha_nacimiento ? String(payload.fecha_nacimiento).trim() : null;
  const fecha_ingreso = String(payload.fecha_ingreso || '').trim();
  const departamento = String(payload.departamento || '').trim();
  const id_turno = Number(payload.id_turno);
  const usuario = String(payload.usuario || '').trim().toLowerCase();
  const contrasena = String(payload.contrasena || '');
  const rol = String(payload.rol || 'EMPLEADO').trim().toUpperCase();

  const faltantes = {};
  if (!numero_empleado) faltantes.numero_empleado = 'Este campo es obligatorio';
  if (!curp) faltantes.curp = 'Este campo es obligatorio';
  if (!nombre) faltantes.nombre = 'Este campo es obligatorio';
  if (!fecha_ingreso) faltantes.fecha_ingreso = 'Este campo es obligatorio';
  if (!departamento) faltantes.departamento = 'Este campo es obligatorio';
  if (!id_turno) faltantes.id_turno = 'Este campo es obligatorio';
  if (!usuario) faltantes.usuario = 'Este campo es obligatorio';
  if (!contrasena || contrasena.length < 6) {
    faltantes.contrasena = contrasena ? 'La contraseña debe tener al menos 6 caracteres' : 'Este campo es obligatorio';
  }
  if (!ROLES_VALIDOS.includes(rol)) faltantes.rol = 'Rol no válido';

  if (Object.keys(faltantes).length > 0) {
    throw httpError(400, 'Complete todos los campos obligatorios', faltantes);
  }

  if (curp.length !== 18 || !CURP_REGEX.test(curp)) {
    throw httpError(400, 'El formato de la CURP no es válido (18 caracteres alfanuméricos)', {
      curp: 'Formato de CURP inválido (18 caracteres)',
    });
  }

  // Validación de unicidad (RF-01.1)
  if (await empleadoDao.findByNumeroEmpleado(numero_empleado)) {
    throw httpError(409, 'Ya existe un empleado registrado con este número de empleado', {
      numero_empleado: 'Ya existe un empleado registrado con este número de empleado',
    });
  }
  if (await empleadoDao.findByCurp(curp)) {
    throw httpError(409, 'Ya existe un empleado registrado con este CURP', {
      curp: 'Ya existe un empleado registrado con este CURP',
    });
  }
  if (await empleadoDao.findByUsuario(usuario)) {
    throw httpError(409, 'Ya existe un empleado registrado con este usuario', {
      usuario: 'Este usuario ya está en uso',
    });
  }

  const contrasena_hash = await bcrypt.hash(contrasena, 10);
  const newId = await empleadoDao.create({
    numero_empleado,
    curp,
    nombre,
    fecha_nacimiento,
    fecha_ingreso,
    departamento,
    usuario,
    contrasena_hash,
    rol,
    id_turno,
  });

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'ALTA_EMPLEADO',
    entidad: 'empleado',
    id_registro: newId,
    detalle: `Alta de empleado ${numero_empleado} (${nombre}, ${departamento}, rol ${rol}).`,
  });

  const creado = await empleadoDao.findById(newId);
  return enriquecerExpediente(creado);
}

async function actualizarEmpleado(idEmpleado, payload, actor) {
  const existente = await empleadoDao.findById(idEmpleado);
  if (!existente) {
    throw httpError(404, 'Empleado no encontrado');
  }

  // RF-01.3: Bloqueo de edición de campos inmutables (numero_empleado y CURP)
  if (
    payload.numero_empleado !== undefined &&
    String(payload.numero_empleado).trim().toUpperCase() !== existente.numero_empleado
  ) {
    throw httpError(400, 'El número de empleado es inmutable y no puede modificarse');
  }
  if (
    payload.curp !== undefined &&
    String(payload.curp).trim().toUpperCase() !== existente.curp
  ) {
    throw httpError(400, 'La CURP es inmutable y no puede modificarse');
  }

  const nombre = String(payload.nombre ?? existente.nombre).trim();
  const fecha_nacimiento = payload.fecha_nacimiento !== undefined ? (payload.fecha_nacimiento || null) : existente.fecha_nacimiento;
  const fecha_ingreso = String(payload.fecha_ingreso ?? existente.fecha_ingreso).trim();
  const departamento = String(payload.departamento ?? existente.departamento).trim();
  const id_turno = Number(payload.id_turno ?? existente.id_turno);
  const estado = String(payload.estado ?? existente.estado).trim();

  if (!nombre || !fecha_ingreso || !departamento || !id_turno || !ESTADOS_VALIDOS.includes(estado)) {
    throw httpError(400, 'Complete todos los campos obligatorios con valores válidos');
  }

  await empleadoDao.update(idEmpleado, {
    nombre,
    fecha_nacimiento,
    fecha_ingreso,
    departamento,
    id_turno,
    estado,
  });

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'ACTUALIZAR_EMPLEADO',
    entidad: 'empleado',
    id_registro: idEmpleado,
    detalle: `Actualización de expediente ${existente.numero_empleado}.`,
  });

  const actualizado = await empleadoDao.findById(idEmpleado);
  return enriquecerExpediente(actualizado);
}

async function darDeBajaEmpleado(idEmpleado, actor) {
  const existente = await empleadoDao.findById(idEmpleado);
  if (!existente) {
    throw httpError(404, 'Empleado no encontrado');
  }
  if (Number(idEmpleado) === Number(actor.id_empleado)) {
    throw httpError(400, 'No puede dar de baja su propia cuenta en sesión');
  }

  await empleadoDao.setEstado(idEmpleado, 'Inactivo');

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'BAJA_LOGICA_EMPLEADO',
    entidad: 'empleado',
    id_registro: idEmpleado,
    detalle: `Baja lógica del empleado ${existente.numero_empleado} (${existente.nombre}). Historial conservado.`,
  });

  const actualizado = await empleadoDao.findById(idEmpleado);
  return enriquecerExpediente(actualizado);
}

async function desbloquearAcceso(idEmpleado, actor) {
  const existente = await empleadoDao.findById(idEmpleado);
  if (!existente) {
    throw httpError(404, 'Empleado no encontrado');
  }

  await empleadoDao.setIntentosFallidos(idEmpleado, 0);

  await logService.registrar({
    id_usuario: actor.id_empleado,
    accion: 'DESBLOQUEO_CUENTA',
    entidad: 'empleado',
    id_registro: idEmpleado,
    detalle: `Acceso desbloqueado para ${existente.usuario} (${existente.numero_empleado}).`,
  });

  const actualizado = await empleadoDao.findById(idEmpleado);
  return enriquecerExpediente(actualizado);
}

async function listarDepartamentos() {
  const dbDeptos = await empleadoDao.findDepartamentos();
  const base = ['Inyección', 'Empaque', 'Calidad', 'Mantenimiento'];
  return Array.from(new Set([...base, ...dbDeptos])).sort();
}

module.exports = {
  verificarAlcanceExpediente,
  listarEmpleados,
  obtenerExpediente,
  obtenerIncidenciasEmpleado,
  obtenerMiExpediente,
  crearEmpleado,
  actualizarEmpleado,
  darDeBajaEmpleado,
  desbloquearAcceso,
  listarDepartamentos,
};
