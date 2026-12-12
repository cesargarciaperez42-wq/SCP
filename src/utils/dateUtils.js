/**
 * Utilidades de fechas (dd/mm/aaaa), horas 24h y cálculo de antigüedad.
 * Trazabilidad: Diseño UI §2.4, SRS §3.2.2 (RF-01.2), SRS §3.2.5 (RF-02.2).
 */

/**
 * Obtiene la fecha local actual en formato YYYY-MM-DD.
 */
function getTodayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Obtiene la hora local actual en formato HH:mm:ss (24 horas).
 */
function getNowTime24(now = new Date()) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Formatea YYYY-MM-DD a dd/mm/aaaa (Diseño UI §2.4).
 */
function formatDateDMY(isoDate) {
  if (!isoDate) return '';
  const str = String(isoDate).slice(0, 10);
  const [y, m, d] = str.split('-');
  if (!y || !m || !d) return str;
  return `${d}/${m}/${y}`;
}

/**
 * Formatea HH:mm:ss a HH:mm (24h).
 */
function formatTimeHM(timeStr) {
  if (!timeStr) return '—';
  return String(timeStr).slice(0, 5);
}

/**
 * Calcula la antigüedad (fecha actual - fecha de ingreso) en años y meses (RF-01.2).
 */
function calcularAntiguedad(fechaIngresoISO, referencia = new Date()) {
  if (!fechaIngresoISO) return { anios: 0, meses: 0, texto: '0 meses' };
  const [y, m, d] = String(fechaIngresoISO).slice(0, 10).split('-').map(Number);
  const inicio = new Date(y, m - 1, d);
  const hoy = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());

  if (inicio > hoy) return { anios: 0, meses: 0, texto: '0 meses' };

  let anios = hoy.getFullYear() - inicio.getFullYear();
  let meses = hoy.getMonth() - inicio.getMonth();
  if (hoy.getDate() < inicio.getDate()) {
    meses -= 1;
  }
  if (meses < 0) {
    anios -= 1;
    meses += 12;
  }

  const partes = [];
  if (anios > 0) partes.push(`${anios} ${anios === 1 ? 'año' : 'años'}`);
  if (meses > 0 || anios === 0) partes.push(`${meses} ${meses === 1 ? 'mes' : 'meses'}`);
  return { anios, meses, texto: partes.join(', ') };
}

/**
 * Convierte HH:mm o HH:mm:ss a minutos totales desde medianoche.
 */
function timeToMinutes(timeStr) {
  const [h, m] = String(timeStr).split(':').map(Number);
  return h * 60 + m;
}

/**
 * Calcula el estado de asistencia según RF-02.1 y RF-02.2:
 * - sin hora_entrada -> FALTA_INJUSTIFICADA
 * - hora_entrada > hora_inicio + tolerancia -> RETARDO
 * - en otro caso -> ASISTENCIA
 * Contempla el cruce de medianoche para el turno Nocturno.
 */
function calcularEstadoAsistencia(horaInicio, toleranciaMinutos, horaEntrada) {
  if (!horaEntrada) return 'FALTA_INJUSTIFICADA';

  const inicioMin = timeToMinutes(horaInicio);
  let entradaMin = timeToMinutes(horaEntrada);

  // Ajuste de cruce de medianoche (ej. turno Nocturno 22:00 con entrada 00:05)
  if (inicioMin >= 20 * 60 && entradaMin < 6 * 60) {
    entradaMin += 24 * 60;
  }

  const limite = inicioMin + Number(toleranciaMinutos);
  if (entradaMin > limite) {
    return 'RETARDO';
  }
  return 'ASISTENCIA';
}

module.exports = {
  getTodayISO,
  getNowTime24,
  formatDateDMY,
  formatTimeHM,
  calcularAntiguedad,
  timeToMinutes,
  calcularEstadoAsistencia,
};
