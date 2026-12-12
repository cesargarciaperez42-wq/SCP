/**
 * Generador de Reportes operativos en pantalla y exportación a PDF (RF-05, P-12).
 * Trazabilidad: SRS §§3.1.3, 3.2.8, Diseño UI §3.4.12.
 */
const PDFDocument = require('pdfkit');
const reporteDao = require('../dao/reporteDao');
const { formatDateDMY } = require('../utils/dateUtils');

const TITULOS_REPORTE = {
  faltas_retardos: 'Resumen de faltas y retardos',
  incidencias: 'Concentrado de incidencias',
  coberturas: 'Coberturas de turno',
};

function validarFiltros({ tipo, desde, hasta }) {
  if (!TITULOS_REPORTE[tipo]) {
    const err = new Error('Tipo de reporte no válido');
    err.status = 400;
    throw err;
  }
  if (!desde || !hasta) {
    const err = new Error('Debe seleccionar fecha inicial y fecha final');
    err.status = 400;
    throw err;
  }
  if (String(desde) > String(hasta)) {
    const err = new Error('La fecha inicial no puede ser posterior a la final');
    err.status = 400;
    throw err;
  }
}

async function generarReporte(filtros) {
  validarFiltros(filtros);
  const { tipo, desde, hasta, departamento = 'Todos', idTurno = 'Todos' } = filtros;

  let filas = [];
  let totales = null;

  if (tipo === 'faltas_retardos') {
    filas = await reporteDao.getResumenFaltasRetardos({ desde, hasta, departamento, idTurno });
    filas = filas.map((f) => ({
      departamento: f.departamento,
      turno: f.turno,
      asistencias: Number(f.asistencias),
      retardos: Number(f.retardos),
      faltas_justificadas: Number(f.faltas_justificadas),
      faltas_injustificadas: Number(f.faltas_injustificadas),
    }));
    totales = filas.reduce(
      (acc, f) => ({
        asistencias: acc.asistencias + f.asistencias,
        retardos: acc.retardos + f.retardos,
        faltas_justificadas: acc.faltas_justificadas + f.faltas_justificadas,
        faltas_injustificadas: acc.faltas_injustificadas + f.faltas_injustificadas,
      }),
      { asistencias: 0, retardos: 0, faltas_justificadas: 0, faltas_injustificadas: 0 }
    );
  } else if (tipo === 'incidencias') {
    filas = await reporteDao.getConcentradoIncidencias({ desde, hasta, departamento, idTurno });
    totales = { total_incidencias: filas.length };
  } else if (tipo === 'coberturas') {
    filas = await reporteDao.getCoberturasTurno({ desde, hasta, departamento, idTurno });
    totales = { total_coberturas: filas.length };
  }

  return {
    tipo,
    titulo: TITULOS_REPORTE[tipo],
    periodo: `${formatDateDMY(desde)} – ${formatDateDMY(hasta)}`,
    filtros: { desde, hasta, departamento, idTurno },
    vacio: filas.length === 0,
    mensaje: filas.length === 0 ? 'No hay información disponible para los criterios seleccionados' : null,
    filas,
    totales,
  };
}

/**
 * Escribe el reporte en formato PDF directamente en un stream HTTP response (RF-05).
 */
async function exportarPDF(filtros, res) {
  const data = await generarReporte(filtros);

  if (data.vacio) {
    const err = new Error('No hay información disponible para los criterios seleccionados');
    err.status = 404;
    throw err;
  }

  const filename = `SCP_${data.tipo}_${filtros.desde}_a_${filtros.hasta}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({ margin: 40, size: 'LETTER' });
  doc.pipe(res);

  // Encabezado institucional
  doc.rect(0, 0, doc.page.width, 65).fill('#241A61');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15)
    .text('SCP — Sistema de Control de Personal', 40, 18);
  doc.font('Helvetica').fontSize(10)
    .text('Poliplast Industrial S.A. de C.V. · Reporte Operativo de Recursos Humanos', 40, 38);

  doc.moveDown(2.5);
  doc.fillColor('#241A61').font('Helvetica-Bold').fontSize(13)
    .text(`${data.titulo}`, 40, 82);
  doc.fillColor('#5F5F5F').font('Helvetica').fontSize(10)
    .text(`Periodo: ${data.periodo}   |   Departamento: ${filtros.departamento || 'Todos'}`, 40, 100);

  let y = 128;

  const drawRow = (cols, widths, isHeader = false, isTotal = false) => {
    if (y > 700) {
      doc.addPage();
      y = 50;
    }
    if (isHeader || isTotal) {
      doc.rect(40, y - 4, 532, 20).fill('#F2F4F8');
    }
    let x = 44;
    doc.fillColor(isHeader ? '#241A61' : '#222222')
      .font(isHeader || isTotal ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(9);
    cols.forEach((txt, i) => {
      doc.text(String(txt ?? ''), x, y, { width: widths[i] - 6, ellipsis: true });
      x += widths[i];
    });
    y += 20;
  };

  if (data.tipo === 'faltas_retardos') {
    const widths = [120, 90, 80, 75, 85, 82];
    drawRow(['Departamento', 'Turno', 'Asistencias', 'Retardos', 'F. Justificadas', 'F. Injustificadas'], widths, true);
    for (const f of data.filas) {
      drawRow([f.departamento, f.turno, f.asistencias, f.retardos, f.faltas_justificadas, f.faltas_injustificadas], widths);
    }
    drawRow([
      'Totales', '',
      data.totales.asistencias,
      data.totales.retardos,
      data.totales.faltas_justificadas,
      data.totales.faltas_injustificadas,
    ], widths, false, true);
  } else if (data.tipo === 'incidencias') {
    const widths = [62, 60, 110, 70, 62, 75, 93];
    drawRow(['Fecha', 'No. Emp.', 'Empleado', 'Depto.', 'Turno', 'Tipo', 'Detalle'], widths, true);
    for (const f of data.filas) {
      drawRow([formatDateDMY(f.fecha), f.numero_empleado, f.empleado, f.departamento, f.turno, f.tipo, f.descripcion], widths);
    }
    drawRow(['Total', '', `${data.totales.total_incidencias} registros`, '', '', '', ''], widths, false, true);
  } else if (data.tipo === 'coberturas') {
    const widths = [65, 65, 135, 135, 132];
    drawRow(['Fecha', 'Turno', 'Empleado ausente', 'Sustituto', 'Observación'], widths, true);
    for (const f of data.filas) {
      drawRow([formatDateDMY(f.fecha), f.turno, f.empleado_ausente, f.sustituto, f.observacion], widths);
    }
    drawRow(['Total', '', `${data.totales.total_coberturas} coberturas`, '', ''], widths, false, true);
  }

  doc.end();
}

module.exports = {
  validarFiltros,
  generarReporte,
  exportarPDF,
};
