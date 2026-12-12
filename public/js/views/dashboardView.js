/**
 * P-02 Panel principal (RR.HH.) — Diseño UI §3.4.2.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, renderBadge } from '../utils.js';

export async function renderDashboardView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'inicio',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando resumen del día...</p>',
  });

  try {
    const data = await apiRequest('/api/asistencias/dashboard');
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Inicio</h1>
          <p class="page-subtitle">Resumen de asistencia · ${formatDateDMY(data.fecha)} · ${escapeHtml(data.hora_actual)}</p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value" style="color:var(--verde-texto);">${data.totales.asistencias}</div>
          <div class="stat-label">Asistencias</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--ambar-texto);">${data.totales.retardos}</div>
          <div class="stat-label">Retardos</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--rojo-texto);">${data.totales.faltas}</div>
          <div class="stat-label">Faltas</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" style="color:var(--azul-accion);">${data.totales.solicitudes_pendientes}</div>
          <div class="stat-label">Solicitudes pendientes</div>
        </div>
      </div>

      <div class="two-col-grid">
        <div>
          <h2 class="section-title">Asistencia de hoy por turno</h2>
          <div class="table-wrap">
            <table class="scp-table">
              <thead>
                <tr>
                  <th>Turno</th>
                  <th>Programados</th>
                  <th>Asistencias</th>
                  <th>Retardos</th>
                  <th>Faltas</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                ${data.por_turno
                  .map(
                    (t) => `
                  <tr>
                    <td><strong>${escapeHtml(t.turno)}</strong></td>
                    <td>${t.programados}</td>
                    <td>${t.estado_pase === 'Por iniciar' ? '—' : t.asistencias}</td>
                    <td>${t.estado_pase === 'Por iniciar' ? '—' : t.retardos}</td>
                    <td>${t.estado_pase === 'Por iniciar' ? '—' : t.faltas}</td>
                    <td>${renderBadge(t.estado_pase)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <h2 class="section-title">Solicitudes pendientes</h2>
          ${
            data.solicitudes_pendientes.length === 0
              ? '<p class="page-subtitle">No hay solicitudes pendientes por revisar.</p>'
              : `<div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
                  ${data.solicitudes_pendientes
                    .map(
                      (s) => `
                    <div style="border-bottom:1px solid #E8ECF2;padding-bottom:10px;">
                      <div><strong>${escapeHtml(s.empleado_nombre)}</strong> · ${escapeHtml(s.tipo)}</div>
                      <div class="page-subtitle">${formatDateDMY(s.fecha_inicio)} – ${formatDateDMY(s.fecha_fin)}</div>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
          <a href="#/solicitudes" class="btn btn-secondary" style="width:100%;">Ir a la bandeja</a>
        </div>
      </div>
    `;
  } catch (err) {
    showFlash('error', err.message);
  }
}
