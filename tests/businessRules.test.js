/**
 * Pruebas unitarias básicas de las reglas de negocio del SCP (Node.js native test runner).
 * Ejecutar: npm test
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calcularAntiguedad,
  calcularEstadoAsistencia,
  formatDateDMY,
} = require('../src/utils/dateUtils');
const { validarTurnoPayload } = require('../src/services/turnoService');
const { verificarAlcanceExpediente } = require('../src/services/empleadoService');
const { validarFechasSolicitud } = require('../src/services/solicitudService');
const { validarFiltros } = require('../src/services/reporteService');

test('RF-01.2: Cálculo de antigüedad (fecha actual - fecha de ingreso)', () => {
  const ref = new Date(2026, 10, 9); // 09/11/2026
  const res = calcularAntiguedad('2022-03-14', ref);
  assert.equal(res.anios, 4);
  assert.equal(res.meses, 7);
  assert.equal(res.texto, '4 años, 7 meses');
});

test('RF-01.2 / RF-06: Verificación de alcance por rol en consulta de expedientes', () => {
  const empMatutino = { id_empleado: 10, id_turno: 1 };
  const empVespertino = { id_empleado: 11, id_turno: 2 };

  const rrhh = { id_empleado: 1, rol: 'RRHH', id_turno: 1 };
  const supervisorMat = { id_empleado: 2, rol: 'SUPERVISOR', id_turno: 1 };
  const empleado10 = { id_empleado: 10, rol: 'EMPLEADO', id_turno: 1 };

  assert.equal(verificarAlcanceExpediente(rrhh, empMatutino), true);
  assert.equal(verificarAlcanceExpediente(rrhh, empVespertino), true);

  assert.equal(verificarAlcanceExpediente(supervisorMat, empMatutino), true);
  assert.equal(verificarAlcanceExpediente(supervisorMat, empVespertino), false);

  assert.equal(verificarAlcanceExpediente(empleado10, empMatutino), true);
  assert.equal(verificarAlcanceExpediente(empleado10, empVespertino), false);
});

test('RF-02.1: Validación de horarios y tolerancias (rechaza negativa o no numérica)', () => {
  const valido = validarTurnoPayload({ hora_inicio: '06:00', tolerancia_minutos: 10 });
  assert.equal(valido.hora_inicio, '06:00:00');
  assert.equal(valido.tolerancia_minutos, 10);

  assert.throws(
    () => validarTurnoPayload({ hora_inicio: '14:00', tolerancia_minutos: -5 }),
    /Ingrese una tolerancia válida/
  );
  assert.throws(
    () => validarTurnoPayload({ hora_inicio: '14:00', tolerancia_minutos: 'abc' }),
    /Ingrese una tolerancia válida/
  );
});

test('RF-02.2: Cálculo automático de estado de asistencia (Asistencia, Retardo, Falta y Nocturno)', () => {
  // Turno Matutino 06:00 + 10 min de tolerancia
  assert.equal(calcularEstadoAsistencia('06:00:00', 10, '05:55:00'), 'ASISTENCIA');
  assert.equal(calcularEstadoAsistencia('06:00:00', 10, '06:10:00'), 'ASISTENCIA');
  assert.equal(calcularEstadoAsistencia('06:00:00', 10, '06:14:00'), 'RETARDO');
  assert.equal(calcularEstadoAsistencia('06:00:00', 10, null), 'FALTA_INJUSTIFICADA');

  // Turno Nocturno 22:00 + 15 min con cruce de medianoche
  assert.equal(calcularEstadoAsistencia('22:00:00', 15, '22:10:00'), 'ASISTENCIA');
  assert.equal(calcularEstadoAsistencia('22:00:00', 15, '00:05:00'), 'RETARDO');
});

test('RF-03: Validación de fechas de solicitud (fecha_fin >= fecha_inicio)', () => {
  assert.doesNotThrow(() => validarFechasSolicitud('2026-09-26', '2026-09-26'));
  assert.throws(
    () => validarFechasSolicitud('2026-09-26', '2026-09-25'),
    /La fecha de fin no puede ser anterior a la fecha de inicio/
  );
});

test('RF-05: Validación de filtros de reportes (rango de fechas válido)', () => {
  assert.doesNotThrow(() =>
    validarFiltros({ tipo: 'faltas_retardos', desde: '2026-10-01', hasta: '2026-10-31' })
  );
  assert.throws(
    () => validarFiltros({ tipo: 'faltas_retardos', desde: '2026-10-31', hasta: '2026-10-01' }),
    /La fecha inicial no puede ser posterior a la final/
  );
});

test('Diseño UI §2.4: Formato de fechas dd/mm/aaaa', () => {
  assert.equal(formatDateDMY('2026-11-09'), '09/11/2026');
});
