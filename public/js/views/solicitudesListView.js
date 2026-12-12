/**
 * P-11 Bandeja de solicitudes (RF-03, Diseño UI §3.4.11).
 * Accesible para RR.HH. y Supervisor.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, renderBadge, renderAlert, openConfirmModal } from '../utils.js';

export async function renderSolicitudesListView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'solicitudes',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando solicitudes...</p>',
  });

  let activeTab = 'PENDIENTE';

  const load = async () => {
    try {
      const todas = await apiRequest('/api/solicitudes');
      const pendientes = todas.filter((s) => s.estado === 'PENDIENTE');
      const aprobadas = todas.filter((s) => s.estado === 'APROBADA');
      const rechazadas = todas.filter((s) => s.estado === 'RECHAZADA');

      const visibles =
        activeTab === 'PENDIENTE' ? pendientes : activeTab === 'APROBADA' ? aprobadas : rechazadas;

      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Solicitudes</h1>
            <p class="page-subtitle">Aprobación de permisos y vacaciones</p>
          </div>
          ${user.rol === 'SUPERVISOR' ? '<a href="#/solicitudes/nueva" class="btn btn-primary">+ Nueva solicitud</a>' : ''}
        </div>

        <div class="tabs" role="tablist">
          <button type="button" class="tab-btn ${activeTab === 'PENDIENTE' ? 'active' : ''}" data-tab="PENDIENTE">Pendientes (${pendientes.length})</button>
          <button type="button" class="tab-btn ${activeTab === 'APROBADA' ? 'active' : ''}" data-tab="APROBADA">Aprobadas (${aprobadas.length})</button>
          <button type="button" class="tab-btn ${activeTab === 'RECHAZADA' ? 'active' : ''}" data-tab="RECHAZADA">Rechazadas (${rechazadas.length})</button>
        </div>

        ${
          visibles.length === 0
            ? renderAlert('neutral', 'No hay solicitudes en esta categoría')
            : `
          <div class="table-wrap">
            <table class="scp-table">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Empleado</th>
                  <th>Tipo</th>
                  <th>Periodo</th>
                  <th>Motivo</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${visibles
                  .map(
                    (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.folio)}</strong></td>
                    <td>${escapeHtml(s.empleado_nombre)}</td>
                    <td>${escapeHtml(s.tipo)}</td>
                    <td style="white-space:nowrap;">${formatDateDMY(s.fecha_inicio)} – ${formatDateDMY(s.fecha_fin)}</td>
                    <td>${escapeHtml(s.motivo)}</td>
                    <td>${renderBadge(s.estado)}</td>
                    <td style="white-space:nowrap;">
                      ${
                        s.estado === 'PENDIENTE'
                          ? `<button type="button" class="btn btn-primary btn-sm btn-aprobar" data-id="${s.id_solicitud}">Aprobar</button>
                             <button type="button" class="btn btn-danger-outline btn-sm btn-rechazar" data-id="${s.id_solicitud}">Rechazar</button>`
                          : '—'
                      }
                    </td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
        }
      `;

      container.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.tab;
          load();
        });
      });

      container.querySelectorAll('.btn-aprobar').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await apiRequest(`/api/solicitudes/${btn.dataset.id}/resolver`, {
              method: 'PATCH',
              body: { decision: 'APROBADA' },
            });
            showFlash('success', res.mensaje);
            await load();
          } catch (err) {
            showFlash('error', err.message);
            await load();
          }
        });
      });

      container.querySelectorAll('.btn-rechazar').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idSol = btn.dataset.id;
          openConfirmModal({
            title: 'Confirmar rechazo',
            message: '¿Rechazar esta solicitud?',
            confirmLabel: 'Rechazar',
            danger: true,
            onConfirm: async () => {
              try {
                const res = await apiRequest(`/api/solicitudes/${idSol}/resolver`, {
                  method: 'PATCH',
                  body: { decision: 'RECHAZADA' },
                });
                showFlash('info', res.mensaje);
                await load();
              } catch (err) {
                showFlash('error', err.message);
              }
            },
          });
        });
      });
    } catch (err) {
      showFlash('error', err.message);
    }
  };

  await load();
}
