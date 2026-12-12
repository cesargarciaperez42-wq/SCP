/**
 * P-12 Reportes operativos con vista previa y exportación PDF (RF-05, Diseño UI §3.4.12).
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, getTodayISO, renderAlert, renderBadge } from '../utils.js';

export async function renderReportesView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'reportes',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando módulo de reportes...</p>',
  });

  try {
    const [turnos, departamentos] = await Promise.all([
      apiRequest('/api/turnos'),
      apiRequest('/api/empleados/departamentos'),
    ]);

    const hoy = getTodayISO();
    const inicioMes = `${hoy.slice(0, 7)}-01`;

    const filtros = {
      tipo: 'faltas_retardos',
      desde: inicioMes,
      hasta: hoy,
      departamento: 'Todos',
      turno: 'Todos',
    };

    let ultimoReporte = null;

    const buildQuery = () => {
      const qs = new URLSearchParams(filtros);
      return qs.toString();
    };

    const drawPreview = (rep) => {
      if (!rep) return '';
      if (rep.vacio) {
        return renderAlert('neutral', rep.mensaje);
      }

      let tableHtml = '';
      if (rep.tipo === 'faltas_retardos') {
        tableHtml = `
          <table class="scp-table">
            <thead>
              <tr>
                <th>Departamento</th>
                <th>Turno</th>
                <th>Asistencias</th>
                <th>Retardos</th>
                <th>Faltas justificadas</th>
                <th>Faltas injustificadas</th>
              </tr>
            </thead>
            <tbody>
              ${rep.filas
                .map(
                  (f) => `
                <tr>
                  <td>${escapeHtml(f.departamento)}</td>
                  <td>${escapeHtml(f.turno)}</td>
                  <td>${f.asistencias}</td>
                  <td>${f.retardos}</td>
                  <td>${f.faltas_justificadas}</td>
                  <td>${f.faltas_injustificadas}</td>
                </tr>
              `
                )
                .join('')}
              <tr class="total-row">
                <td colspan="2">Totales</td>
                <td>${rep.totales.asistencias}</td>
                <td>${rep.totales.retardos}</td>
                <td>${rep.totales.faltas_justificadas}</td>
                <td>${rep.totales.faltas_injustificadas}</td>
              </tr>
            </tbody>
          </table>
        `;
      } else if (rep.tipo === 'incidencias') {
        tableHtml = `
          <table class="scp-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>No. empleado</th>
                <th>Empleado</th>
                <th>Departamento</th>
                <th>Turno</th>
                <th>Tipo</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              ${rep.filas
                .map(
                  (f) => `
                <tr>
                  <td>${formatDateDMY(f.fecha)}</td>
                  <td><strong>${escapeHtml(f.numero_empleado)}</strong></td>
                  <td>${escapeHtml(f.empleado)}</td>
                  <td>${escapeHtml(f.departamento)}</td>
                  <td>${escapeHtml(f.turno)}</td>
                  <td>${renderBadge(f.tipo)}</td>
                  <td>${escapeHtml(f.descripcion)}</td>
                </tr>
              `
                )
                .join('')}
              <tr class="total-row">
                <td colspan="6">Total de incidencias</td>
                <td>${rep.totales.total_incidencias}</td>
              </tr>
            </tbody>
          </table>
        `;
      } else {
        tableHtml = `
          <table class="scp-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Turno</th>
                <th>Empleado ausente</th>
                <th>Sustituto</th>
                <th>Observación</th>
              </tr>
            </thead>
            <tbody>
              ${rep.filas
                .map(
                  (f) => `
                <tr>
                  <td>${formatDateDMY(f.fecha)}</td>
                  <td>${escapeHtml(f.turno)}</td>
                  <td>${escapeHtml(f.empleado_ausente)}</td>
                  <td>${escapeHtml(f.sustituto)}</td>
                  <td>${escapeHtml(f.observacion)}</td>
                </tr>
              `
                )
                .join('')}
              <tr class="total-row">
                <td colspan="4">Total de coberturas</td>
                <td>${rep.totales.total_coberturas}</td>
              </tr>
            </tbody>
          </table>
        `;
      }

      return `
        <div class="panel">
          <h2 class="section-title">${escapeHtml(rep.titulo)} · ${escapeHtml(rep.periodo)}</h2>
          <div class="table-wrap">${tableHtml}</div>
        </div>
      `;
    };

    const draw = () => {
      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Reportes</h1>
            <p class="page-subtitle">Reportes operativos por rango de fechas, departamento y turno</p>
          </div>
        </div>

        <div class="filter-bar">
          <div class="form-field">
            <label class="form-label" for="rTipo">Tipo de reporte</label>
            <select id="rTipo" class="form-select">
              <option value="faltas_retardos" ${filtros.tipo === 'faltas_retardos' ? 'selected' : ''}>Resumen de faltas y retardos</option>
              <option value="incidencias" ${filtros.tipo === 'incidencias' ? 'selected' : ''}>Concentrado de incidencias</option>
              <option value="coberturas" ${filtros.tipo === 'coberturas' ? 'selected' : ''}>Coberturas de turno</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rDesde">Desde</label>
            <input id="rDesde" type="date" class="form-input" value="${escapeHtml(filtros.desde)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rHasta">Hasta</label>
            <input id="rHasta" type="date" class="form-input" value="${escapeHtml(filtros.hasta)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rDepto">Departamento</label>
            <select id="rDepto" class="form-select">
              <option value="Todos">Todos</option>
              ${departamentos
                .map((d) => `<option value="${escapeHtml(d)}" ${filtros.departamento === d ? 'selected' : ''}>${escapeHtml(d)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rTurno">Turno</label>
            <select id="rTurno" class="form-select">
              <option value="Todos">Todos</option>
              ${turnos
                .map((t) => `<option value="${t.id_turno}" ${String(filtros.turno) === String(t.id_turno) ? 'selected' : ''}>${escapeHtml(t.tipo)}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <div class="form-actions" style="margin-top:0;margin-bottom:18px;">
          <button type="button" id="btnGenerarRep" class="btn btn-primary">Generar reporte</button>
          <button type="button" id="btnExportarPdf" class="btn btn-secondary" ${!ultimoReporte || ultimoReporte.vacio ? 'disabled' : ''}>Exportar PDF</button>
        </div>

        <div id="reportePreview">${drawPreview(ultimoReporte)}</div>
      `;

      const sync = () => {
        filtros.tipo = document.getElementById('rTipo').value;
        filtros.desde = document.getElementById('rDesde').value;
        filtros.hasta = document.getElementById('rHasta').value;
        filtros.departamento = document.getElementById('rDepto').value;
        filtros.turno = document.getElementById('rTurno').value;
      };

      document.getElementById('btnGenerarRep').addEventListener('click', async () => {
        sync();
        if (filtros.desde > filtros.hasta) {
          showFlash('error', 'La fecha inicial no puede ser posterior a la final');
          return;
        }
        try {
          ultimoReporte = await apiRequest(`/api/reportes?${buildQuery()}`);
          showFlash(null, '');
          draw();
        } catch (err) {
          showFlash('error', err.message);
        }
      });

      document.getElementById('btnExportarPdf').addEventListener('click', () => {
        sync();
        window.open(`/api/reportes/pdf?${buildQuery()}`, '_blank');
      });
    };

    draw();
  } catch (err) {
    showFlash('error', err.message);
  }
}
