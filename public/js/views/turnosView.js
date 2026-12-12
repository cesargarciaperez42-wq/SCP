/**
 * P-07 Configuración de horarios y tolerancias por turno (RF-02.1, Diseño UI §3.4.7).
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatTimeHM, renderAlert } from '../utils.js';

export async function renderTurnosView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'turnos',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando configuración de turnos...</p>',
  });

  let turnos = [];
  let editingId = null;
  let rowError = '';

  const draw = () => {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Turnos y horarios</h1>
          <p class="page-subtitle">Hora de inicio y tolerancia (minutos) antes de marcar retardo</p>
        </div>
      </div>

      <div class="table-wrap" style="margin-bottom:16px;">
        <table class="scp-table">
          <thead>
            <tr>
              <th>Turno</th>
              <th>Hora de inicio (24h)</th>
              <th>Tolerancia (min)</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${turnos
              .map((t) => {
                if (editingId === t.id_turno) {
                  return `
                    <tr class="editing-row">
                      <td><strong>${escapeHtml(t.tipo)}</strong></td>
                      <td>
                        <input id="editHora" type="time" class="form-input" style="max-width:140px;" value="${formatTimeHM(t.hora_inicio)}" />
                      </td>
                      <td>
                        <input id="editTol" type="number" class="form-input ${rowError ? 'is-error' : ''}" style="max-width:120px;" value="${t.tolerancia_minutos}" />
                        ${rowError ? `<div class="field-error">&#9888; ${escapeHtml(rowError)}</div>` : ''}
                      </td>
                      <td style="white-space:nowrap;">
                        <button type="button" id="btnGuardarTurno" class="btn btn-primary btn-sm">Guardar</button>
                        <button type="button" id="btnCancelarTurno" class="btn btn-secondary btn-sm">Cancelar</button>
                      </td>
                    </tr>
                  `;
                }
                return `
                  <tr>
                    <td><strong>${escapeHtml(t.tipo)}</strong></td>
                    <td>${formatTimeHM(t.hora_inicio)}</td>
                    <td>${t.tolerancia_minutos}</td>
                    <td>
                      <button type="button" class="btn btn-secondary btn-sm btn-edit-turno" data-id="${t.id_turno}">Editar</button>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>

      ${renderAlert('info', 'Los cambios se aplican a los registros de asistencia del turno seleccionado.')}
    `;

    container.querySelectorAll('.btn-edit-turno').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingId = Number(btn.dataset.id);
        rowError = '';
        draw();
      });
    });

    const cancelBtn = document.getElementById('btnCancelarTurno');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        editingId = null;
        rowError = '';
        draw();
      });
    }

    const saveBtn = document.getElementById('btnGuardarTurno');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const hora_inicio = document.getElementById('editHora').value;
        const tolerancia_minutos = document.getElementById('editTol').value;

        const parsed = Number(tolerancia_minutos);
        if (tolerancia_minutos === '' || !Number.isInteger(parsed) || parsed < 0) {
          rowError = 'Ingrese una tolerancia válida (número entero ≥ 0)';
          draw();
          return;
        }

        try {
          const res = await apiRequest(`/api/turnos/${editingId}`, {
            method: 'PUT',
            body: { hora_inicio, tolerancia_minutos: parsed },
          });
          turnos = await apiRequest('/api/turnos');
          editingId = null;
          rowError = '';
          showFlash('success', res.mensaje);
          draw();
        } catch (err) {
          rowError = err.message;
          showFlash('error', err.message);
          draw();
        }
      });
    }
  };

  try {
    turnos = await apiRequest('/api/turnos');
    draw();
  } catch (err) {
    showFlash('error', err.message);
  }
}
