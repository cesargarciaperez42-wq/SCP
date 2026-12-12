/**
 * P-10 Nueva solicitud de permiso o vacaciones (RF-03, Diseño UI §3.4.10).
 * Accesible para Empleado y Supervisor.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, getTodayISO } from '../utils.js';
import { setFlash } from '../app.js';

export async function renderSolicitudFormView(user, flash) {
  const activeMenu = user.rol === 'EMPLEADO' ? 'nueva-solicitud' : 'solicitudes';
  const backHash = user.rol === 'EMPLEADO' ? '#/mi-expediente' : '#/solicitudes';

  const container = renderLayout({
    user,
    activeMenu,
    flash,
    contentHtml: '<p class="page-subtitle">Cargando formulario...</p>',
  });

  try {
    let empleadosTurno = [];
    if (user.rol === 'SUPERVISOR') {
      const res = await apiRequest('/api/empleados?estado=Activo&limit=100');
      empleadosTurno = res.rows;
    }

    const hoy = getTodayISO();
    let fieldErrors = {};
    const formState = {
      id_empleado: user.rol === 'SUPERVISOR' && empleadosTurno[0] ? String(empleadosTurno[0].id_empleado) : String(user.id_empleado),
      tipo: 'Permiso con goce de sueldo',
      fecha_inicio: hoy,
      fecha_fin: hoy,
      motivo: '',
    };

    const draw = () => {
      const errHtml = (k) =>
        fieldErrors[k] ? `<div class="field-error">&#9888; ${escapeHtml(fieldErrors[k])}</div>` : '';
      const errCls = (k) => (fieldErrors[k] ? 'is-error' : '');

      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Nueva solicitud</h1>
            <p class="page-subtitle">Permiso o vacaciones</p>
          </div>
        </div>

        <form id="solForm" novalidate style="max-width:720px;">
          <div class="form-grid">
            <div class="form-field full">
              <label class="form-label" for="solEmp">Empleado</label>
              ${
                user.rol === 'SUPERVISOR'
                  ? `<select id="solEmp" class="form-select">
                      ${empleadosTurno
                        .map(
                          (e) =>
                            `<option value="${e.id_empleado}" ${String(e.id_empleado) === formState.id_empleado ? 'selected' : ''}>${escapeHtml(e.nombre)} · ${escapeHtml(e.numero_empleado)}</option>`
                        )
                        .join('')}
                    </select>`
                  : `<input id="solEmp" class="form-input" value="${escapeHtml(user.nombre)} · ${escapeHtml(user.numero_empleado)}" disabled />`
              }
            </div>

            <div class="form-field full">
              <label class="form-label">Tipo de solicitud *</label>
              <div class="radio-group">
                ${['Permiso con goce de sueldo', 'Permiso sin goce de sueldo', 'Vacaciones']
                  .map(
                    (tipo) => `
                  <label>
                    <input type="radio" name="tipo" value="${tipo}" ${formState.tipo === tipo ? 'checked' : ''} />
                    ${tipo}
                  </label>
                `
                  )
                  .join('')}
              </div>
              ${errHtml('tipo')}
            </div>

            <div class="form-field">
              <label class="form-label" for="solInicio">Fecha de inicio *</label>
              <input id="solInicio" type="date" class="form-input ${errCls('fecha_inicio')}" value="${escapeHtml(formState.fecha_inicio)}" />
              ${errHtml('fecha_inicio')}
            </div>

            <div class="form-field">
              <label class="form-label" for="solFin">Fecha de fin *</label>
              <input id="solFin" type="date" class="form-input ${errCls('fecha_fin')}" value="${escapeHtml(formState.fecha_fin)}" />
              ${errHtml('fecha_fin')}
            </div>

            <div class="form-field full">
              <label class="form-label" for="solMotivo">Motivo *</label>
              <textarea id="solMotivo" class="form-textarea ${errCls('motivo')}" placeholder="Describa brevemente el motivo">${escapeHtml(formState.motivo)}</textarea>
              ${errHtml('motivo')}
            </div>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Enviar solicitud</button>
            <a href="${backHash}" class="btn btn-secondary">Cancelar</a>
          </div>
        </form>
      `;

      document.getElementById('solForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        fieldErrors = {};
        if (user.rol === 'SUPERVISOR') {
          formState.id_empleado = document.getElementById('solEmp').value;
        }
        const checkedTipo = container.querySelector('input[name="tipo"]:checked');
        formState.tipo = checkedTipo ? checkedTipo.value : '';
        formState.fecha_inicio = document.getElementById('solInicio').value;
        formState.fecha_fin = document.getElementById('solFin').value;
        formState.motivo = document.getElementById('solMotivo').value.trim();

        if (!formState.fecha_inicio) fieldErrors.fecha_inicio = 'Este campo es obligatorio';
        if (!formState.fecha_fin) fieldErrors.fecha_fin = 'Este campo es obligatorio';
        if (!formState.motivo) fieldErrors.motivo = 'Este campo es obligatorio';
        if (formState.fecha_inicio && formState.fecha_fin && formState.fecha_fin < formState.fecha_inicio) {
          fieldErrors.fecha_fin = 'La fecha de fin no puede ser anterior a la fecha de inicio';
        }

        if (Object.keys(fieldErrors).length > 0) {
          draw();
          return;
        }

        try {
          const res = await apiRequest('/api/solicitudes', {
            method: 'POST',
            body: {
              id_empleado: user.rol === 'SUPERVISOR' ? Number(formState.id_empleado) : undefined,
              tipo: formState.tipo,
              fecha_inicio: formState.fecha_inicio,
              fecha_fin: formState.fecha_fin,
              motivo: formState.motivo,
            },
          });
          setFlash('success', res.mensaje);
          window.location.hash = backHash;
        } catch (err) {
          fieldErrors = err.fields || {};
          showFlash('error', err.message);
          draw();
        }
      });
    };

    draw();
  } catch (err) {
    showFlash('error', err.message);
  }
}
