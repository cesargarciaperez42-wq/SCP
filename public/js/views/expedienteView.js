/**
 * P-05 Expediente: datos generales + P-06 Expediente: historial de incidencias + pestaña Solicitudes.
 * Trazabilidad: RF-01.2, RF-01.3, RF-04, Diseño UI §§3.4.5, 3.4.6.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, renderBadge, renderAlert, openConfirmModal } from '../utils.js';

export async function renderExpedienteView(user, empId, initialTab, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'empleados',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando expediente...</p>',
  });

  try {
    const [emp, turnos, departamentos] = await Promise.all([
      apiRequest(`/api/empleados/${empId}`),
      apiRequest('/api/turnos'),
      apiRequest('/api/empleados/departamentos'),
    ]);

    const puedeEditar = user.rol === 'RRHH';

    const headerHtml = `
      <div class="page-header">
        <div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h1 class="page-title">${escapeHtml(emp.nombre)}</h1>
            ${renderBadge(emp.estado)}
            ${emp.cuenta_bloqueada ? '<span class="badge badge-error">Acceso bloqueado</span>' : ''}
          </div>
          <p class="page-subtitle">
            ${escapeHtml(emp.numero_empleado)} · ${escapeHtml(emp.departamento)} · Turno ${escapeHtml(emp.turno_tipo)} · Antigüedad: ${escapeHtml(emp.antiguedad_texto)}
          </p>
        </div>
        <a href="#/empleados" style="font-weight:700;">&larr; Volver a Empleados</a>
      </div>

      <div class="tabs" role="tablist">
        <a href="#/empleados/${empId}" class="tab-btn ${initialTab === 'datos' ? 'active' : ''}">Datos generales</a>
        <a href="#/empleados/${empId}/incidencias" class="tab-btn ${initialTab === 'incidencias' ? 'active' : ''}">Historial de incidencias</a>
        <a href="#/empleados/${empId}/solicitudes" class="tab-btn ${initialTab === 'solicitudes' ? 'active' : ''}">Solicitudes</a>
      </div>
    `;

    // Pestaña P-05: Datos generales
    if (initialTab === 'datos') {
      container.innerHTML = `
        ${headerHtml}
        <form id="editEmpForm" novalidate>
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label"><span>Número de empleado</span><span class="locked-tag">Bloqueado</span></label>
              <input class="form-input" value="${escapeHtml(emp.numero_empleado)}" disabled />
            </div>
            <div class="form-field">
              <label class="form-label"><span>CURP</span><span class="locked-tag">Bloqueado</span></label>
              <input class="form-input" value="${escapeHtml(emp.curp)}" disabled />
            </div>
            <div class="form-field">
              <label class="form-label" for="eNombre">Nombre completo</label>
              <input id="eNombre" class="form-input" value="${escapeHtml(emp.nombre)}" ${puedeEditar ? '' : 'disabled'} />
            </div>
            <div class="form-field">
              <label class="form-label" for="eIngreso">Fecha de ingreso</label>
              <input id="eIngreso" type="date" class="form-input" value="${escapeHtml(String(emp.fecha_ingreso).slice(0, 10))}" ${puedeEditar ? '' : 'disabled'} />
            </div>
            <div class="form-field">
              <label class="form-label" for="eDepto">Departamento</label>
              <select id="eDepto" class="form-select" ${puedeEditar ? '' : 'disabled'}>
                ${departamentos
                  .map((d) => `<option value="${escapeHtml(d)}" ${emp.departamento === d ? 'selected' : ''}>${escapeHtml(d)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="eTurno">Turno</label>
              <select id="eTurno" class="form-select" ${puedeEditar ? '' : 'disabled'}>
                ${turnos
                  .map((t) => `<option value="${t.id_turno}" ${Number(emp.id_turno) === Number(t.id_turno) ? 'selected' : ''}>${escapeHtml(t.tipo)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="eEstado">Estado</label>
              <select id="eEstado" class="form-select" ${puedeEditar ? '' : 'disabled'}>
                <option value="Activo" ${emp.estado === 'Activo' ? 'selected' : ''}>Activo</option>
                <option value="Inactivo" ${emp.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label">Última modificación</label>
              <input class="form-input" value="${escapeHtml(emp.fecha_modificacion || '—')}" disabled />
            </div>
          </div>

          ${
            puedeEditar
              ? `
            <div class="form-actions" style="max-width:780px;justify-content:space-between;padding-top:16px;border-top:1px solid #E8ECF2;">
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="submit" class="btn btn-primary">Guardar cambios</button>
                <a href="#/empleados" class="btn btn-secondary">Cancelar</a>
              </div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                ${emp.cuenta_bloqueada ? '<button type="button" id="btnDesbloquear" class="btn btn-secondary">Desbloquear acceso</button>' : ''}
                ${emp.estado === 'Activo' ? '<button type="button" id="btnBaja" class="btn btn-danger-outline">Dar de baja</button>' : ''}
              </div>
            </div>
          `
              : ''
          }
        </form>
      `;

      if (puedeEditar) {
        document.getElementById('editEmpForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await apiRequest(`/api/empleados/${empId}`, {
              method: 'PUT',
              body: {
                nombre: document.getElementById('eNombre').value.trim(),
                fecha_ingreso: document.getElementById('eIngreso').value,
                departamento: document.getElementById('eDepto').value,
                id_turno: Number(document.getElementById('eTurno').value),
                estado: document.getElementById('eEstado').value,
              },
            });
            showFlash('success', res.mensaje);
            renderExpedienteView(user, empId, 'datos', { type: 'success', message: res.mensaje });
          } catch (err) {
            showFlash('error', err.message);
          }
        });

        const btnBaja = document.getElementById('btnBaja');
        if (btnBaja) {
          btnBaja.addEventListener('click', () => {
            openConfirmModal({
              title: 'Confirmar baja lógica',
              message: '¿Dar de baja a este empleado? Su historial se conservará.',
              confirmLabel: 'Dar de baja',
              danger: true,
              onConfirm: async () => {
                try {
                  const res = await apiRequest(`/api/empleados/${empId}/baja`, { method: 'PATCH' });
                  renderExpedienteView(user, empId, 'datos', { type: 'success', message: res.mensaje });
                } catch (err) {
                  showFlash('error', err.message);
                }
              },
            });
          });
        }

        const btnDesb = document.getElementById('btnDesbloquear');
        if (btnDesb) {
          btnDesb.addEventListener('click', async () => {
            try {
              const res = await apiRequest(`/api/empleados/${empId}/desbloquear`, { method: 'PATCH' });
              renderExpedienteView(user, empId, 'datos', { type: 'success', message: res.mensaje });
            } catch (err) {
              showFlash('error', err.message);
            }
          });
        }
      }
      return;
    }

    // Pestaña P-06: Historial de incidencias (solo lectura, automático)
    if (initialTab === 'incidencias') {
      let tipoFiltro = 'Todas';

      const loadIncidencias = async () => {
        const qs = tipoFiltro && tipoFiltro !== 'Todas' ? `?tipo=${encodeURIComponent(tipoFiltro)}` : '';
        const incidencias = await apiRequest(`/api/empleados/${empId}/incidencias${qs}`);

        container.innerHTML = `
          ${headerHtml}
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:16px;">
            <div class="form-field" style="width:240px;">
              <label class="form-label" for="filtroTipoInc">Tipo de incidencia</label>
              <select id="filtroTipoInc" class="form-select">
                ${['Todas', 'Retardo', 'Falta justificada', 'Falta injustificada', 'Permiso', 'Suspensión']
                  .map((t) => `<option value="${t}" ${tipoFiltro === t ? 'selected' : ''}>${t}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="alert alert-neutral" style="margin:0;">
              <span>&#9432;</span>
              <span>Registro automático de solo lectura: se genera desde el pase de lista y las solicitudes.</span>
            </div>
          </div>

          ${
            incidencias.length === 0
              ? renderAlert('neutral', 'Sin incidencias registradas')
              : `
            <div class="table-wrap">
              <table class="scp-table">
                <thead>
                  <tr>
                    <th>Fecha &darr;</th>
                    <th>Tipo</th>
                    <th>Origen</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  ${incidencias
                    .map(
                      (inc) => `
                    <tr>
                      <td>${formatDateDMY(inc.fecha)}</td>
                      <td>${renderBadge(inc.tipo)}</td>
                      <td>${escapeHtml(inc.origen)}</td>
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
        `;

        document.getElementById('filtroTipoInc').addEventListener('change', (e) => {
          tipoFiltro = e.target.value;
          loadIncidencias();
        });
      };

      await loadIncidencias();
      return;
    }

    // Pestaña Solicitudes del empleado
    const solicitudes = await apiRequest(`/api/solicitudes?id_empleado=${empId}`);
    container.innerHTML = `
      ${headerHtml}
      ${
        solicitudes.length === 0
          ? renderAlert('neutral', 'Este empleado no tiene solicitudes registradas')
          : `
        <div class="table-wrap">
          <table class="scp-table">
            <thead>
              <tr>
                <th>Folio</th>
                <th>Tipo</th>
                <th>Periodo</th>
                <th>Motivo</th>
                <th>Estado</th>
              </tr>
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
    `;
  } catch (err) {
    showFlash('error', err.message);
    container.innerHTML = '<a href="#/empleados" class="btn btn-secondary">Volver a Empleados</a>';
  }
}
