/**
 * P-13 Mi expediente (vista de Empleado, solo consulta) — Diseño UI §3.4.13.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, formatTimeHM, renderAlert, renderBadge } from '../utils.js';

export async function renderMiExpedienteView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'mi-expediente',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando tu expediente...</p>',
  });

  try {
    const { empleado, incidencias, solicitudes } = await apiRequest('/api/empleados/mi-expediente');

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Mi expediente</h1>
        </div>
      </div>

      ${renderAlert('info', 'Vista de solo consulta: para corregir sus datos acuda a Recursos Humanos.')}

      <div class="equal-grid" style="margin-bottom:20px;">
        <div class="panel" style="background:#FAFBFD;">
          <h2 class="section-title">Mis datos</h2>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div><strong style="color:var(--gris-oscuro);">Nombre:</strong> ${escapeHtml(empleado.nombre)}</div>
            <div><strong style="color:var(--gris-oscuro);">No. empleado:</strong> ${escapeHtml(empleado.numero_empleado)}</div>
            <div><strong style="color:var(--gris-oscuro);">Turno:</strong> ${escapeHtml(empleado.turno_tipo)} (${formatTimeHM(empleado.turno_hora_inicio)})</div>
            <div><strong style="color:var(--gris-oscuro);">Departamento:</strong> ${escapeHtml(empleado.departamento)}</div>
            <div><strong style="color:var(--gris-oscuro);">Fecha de ingreso:</strong> ${formatDateDMY(empleado.fecha_ingreso)}</div>
            <div><strong style="color:var(--gris-oscuro);">Antigüedad:</strong> ${escapeHtml(empleado.antiguedad_texto)}</div>
          </div>
        </div>

        <div class="panel">
          <h2 class="section-title">Mi historial reciente</h2>
          ${
            incidencias.length === 0
              ? renderAlert('neutral', 'Sin incidencias registradas')
              : `
            <div class="table-wrap">
              <table class="scp-table">
                <thead>
                  <tr><th>Fecha</th><th>Tipo</th><th>Detalle</th></tr>
                </thead>
                <tbody>
                  ${incidencias
                    .map(
                      (inc) => `
                    <tr>
                      <td>${formatDateDMY(inc.fecha)}</td>
                      <td>${renderBadge(inc.tipo)}</td>
                      <td>${escapeHtml(inc.descripcion)}</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          }
        </div>
      </div>

      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
          <h2 class="section-title" style="margin:0;">Estado de mis solicitudes</h2>
          <a href="#/solicitudes/nueva" class="btn btn-primary btn-sm">Nueva solicitud</a>
        </div>
        ${
          solicitudes.length === 0
            ? renderAlert('neutral', 'No tienes solicitudes registradas')
            : `
          <div class="table-wrap">
            <table class="scp-table">
              <thead>
                <tr><th>Folio</th><th>Tipo</th><th>Periodo</th><th>Motivo</th><th>Estado</th></tr>
              </thead>
              <tbody>
                ${solicitudes
                  .map(
                    (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.folio)}</strong></td>
                    <td>${escapeHtml(s.tipo)}</td>
                    <td>${formatDateDMY(s.fecha_inicio)} – ${formatDateDMY(s.fecha_fin)}</td>
                    <td>${escapeHtml(s.motivo)}</td>
                    <td>${renderBadge(s.estado)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    `;
  } catch (err) {
    showFlash('error', err.message);
  }
}
