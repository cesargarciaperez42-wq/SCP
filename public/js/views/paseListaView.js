/**
 * P-08 Pase de lista + P-09 Modal Asignar cobertura de turno + Modal Corregir.
 * Trazabilidad: RF-02.2, RF-04, Diseño UI §§3.4.8, 3.4.9.
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, formatDateDMY, formatTimeHM, renderBadge, openModal, closeModal } from '../utils.js';

export async function renderPaseListaView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'pase-lista',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando pase de lista...</p>',
  });

  const load = async () => {
    try {
      const data = await apiRequest('/api/asistencias/pase-lista');
      const { turno, empleados, contadores, fecha, hora_actual } = data;

      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Pase de lista</h1>
            <p class="page-subtitle">
              Turno ${escapeHtml(turno.tipo)} · ${formatDateDMY(fecha)} · Hora actual ${escapeHtml(hora_actual)}
            </p>
          </div>
          <div class="panel" style="padding:8px 14px;background:var(--gris-claro);">
            <strong style="color:var(--azul-institucional);font-size:13px;">
              Regla del turno: inicio ${formatTimeHM(turno.hora_inicio)} · tolerancia ${turno.tolerancia_minutos} min
            </strong>
          </div>
        </div>

        <div class="table-wrap" style="margin-bottom:20px;">
          <table class="scp-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Empleado</th>
                <th>Entrada</th>
                <th>Acción</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${empleados
                .map((emp) => {
                  const esFalta = emp.asistencia_estado === 'FALTA_INJUSTIFICADA' || emp.asistencia_estado === 'FALTA_JUSTIFICADA';
                  let accionHtml = '';

                  if (!emp.id_asistencia) {
                    accionHtml = `
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-lg btn-entrada" data-emp="${emp.id_empleado}">Registrar entrada</button>
                        <button type="button" class="btn btn-danger-outline btn-lg btn-falta" data-emp="${emp.id_empleado}">No asistió</button>
                      </div>
                    `;
                  } else {
                    accionHtml = `
                      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                        <button type="button" class="btn btn-secondary btn-sm btn-corregir"
                          data-asist="${emp.id_asistencia}"
                          data-nombre="${escapeHtml(emp.nombre)}"
                          data-hora="${emp.hora_entrada ? formatTimeHM(emp.hora_entrada) : ''}"
                          data-falta="${esFalta ? '1' : '0'}">Corregir</button>
                        ${
                          esFalta && !emp.id_cobertura
                            ? `<button type="button" class="btn btn-secondary btn-sm btn-cobertura"
                                data-asist="${emp.id_asistencia}"
                                data-ausente="${escapeHtml(emp.nombre)} · ${escapeHtml(emp.numero_empleado)}">Asignar cobertura</button>`
                            : ''
                        }
                        ${
                          emp.id_cobertura
                            ? `<span class="badge badge-info">Cubre: ${escapeHtml(emp.sustituto_nombre)} (${escapeHtml(emp.sustituto_numero)})</span>`
                            : ''
                        }
                      </div>
                    `;
                  }

                  return `
                    <tr>
                      <td><strong>${escapeHtml(emp.numero_empleado)}</strong></td>
                      <td>${escapeHtml(emp.nombre)}</td>
                      <td>${formatTimeHM(emp.hora_entrada)}</td>
                      <td>${accionHtml}</td>
                      <td>${renderBadge(emp.asistencia_estado)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value" style="color:var(--verde-texto);">${contadores.asistencias}</div>
            <div class="stat-label">Asistencias</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--ambar-texto);">${contadores.retardos}</div>
            <div class="stat-label">Retardos</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--rojo-texto);">${contadores.faltas}</div>
            <div class="stat-label">Faltas</div>
          </div>
          <div class="stat-card">
            <div class="stat-value" style="color:var(--azul-institucional);">${contadores.sin_registrar}</div>
            <div class="stat-label">Sin registrar</div>
          </div>
        </div>
      `;

      // Registrar entrada (toma hora actual)
      container.querySelectorAll('.btn-entrada').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await apiRequest('/api/asistencias', {
              method: 'POST',
              body: { id_empleado: Number(btn.dataset.emp), no_asistio: false },
            });
            showFlash('success', 'Entrada registrada correctamente');
            await load();
          } catch (err) {
            showFlash('error', err.message);
            await load();
          }
        });
      });

      // Registrar falta ("No asistió")
      container.querySelectorAll('.btn-falta').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await apiRequest('/api/asistencias', {
              method: 'POST',
              body: { id_empleado: Number(btn.dataset.emp), no_asistio: true },
            });
            showFlash('info', 'Falta registrada. Puede asignar una cobertura si es necesario.');
            await load();
          } catch (err) {
            showFlash('error', err.message);
            await load();
          }
        });
      });

      // Modal P-09: Asignar cobertura de turno
      container.querySelectorAll('.btn-cobertura').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const idAsistencia = Number(btn.dataset.asist);
          const ausenteTxt = btn.dataset.ausente;
          try {
            const disponibles = await apiRequest(`/api/coberturas/disponibles?fecha=${encodeURIComponent(fecha)}`);
            openModal(
              `
                <h3 class="modal-title">Asignar cobertura de turno</h3>
                <div id="cobError"></div>
                <div class="form-grid" style="margin-bottom:14px;">
                  <div class="form-field">
                    <label class="form-label">Empleado ausente</label>
                    <input class="form-input" value="${escapeHtml(ausenteTxt)}" disabled />
                  </div>
                  <div class="form-field">
                    <label class="form-label">Turno y fecha</label>
                    <input class="form-input" value="${escapeHtml(turno.tipo)} · ${formatDateDMY(fecha)}" disabled />
                  </div>
                </div>
                <div class="form-field" style="margin-bottom:14px;">
                  <label class="form-label" for="selSustituto">Empleado sustituto (disponible) *</label>
                  <select id="selSustituto" class="form-select">
                    <option value="">Seleccione un empleado</option>
                    ${disponibles
                      .map(
                        (d) =>
                          `<option value="${d.id_empleado}">${escapeHtml(d.nombre)} · ${escapeHtml(d.numero_empleado)} — Disponible (${escapeHtml(d.turno_tipo)})</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <div class="form-field">
                  <label class="form-label" for="txtObsCob">Observación</label>
                  <textarea id="txtObsCob" class="form-textarea" placeholder="Opcional: motivo o indicaciones de la cobertura"></textarea>
                </div>
                <div class="modal-actions">
                  <button type="button" id="btnCancelCob" class="btn btn-secondary">Cancelar</button>
                  <button type="button" id="btnSaveCob" class="btn btn-primary">Asignar cobertura</button>
                </div>
              `,
              (root) => {
                root.querySelector('#btnCancelCob').addEventListener('click', closeModal);
                root.querySelector('#btnSaveCob').addEventListener('click', async () => {
                  const idSust = root.querySelector('#selSustituto').value;
                  const obs = root.querySelector('#txtObsCob').value.trim();
                  if (!idSust) {
                    root.querySelector('#cobError').innerHTML =
                      '<div class="alert alert-error">&#9888; Seleccione un empleado disponible</div>';
                    return;
                  }
                  try {
                    const res = await apiRequest('/api/coberturas', {
                      method: 'POST',
                      body: {
                        id_asistencia: idAsistencia,
                        id_empleado_sustituto: Number(idSust),
                        observacion: obs,
                      },
                    });
                    closeModal();
                    showFlash('success', res.mensaje);
                    await load();
                  } catch (err) {
                    root.querySelector('#cobError').innerHTML =
                      `<div class="alert alert-error">&#9888; ${escapeHtml(err.message)}</div>`;
                  }
                });
              }
            );
          } catch (err) {
            showFlash('error', err.message);
          }
        });
      });

      // Modal Corregir registro de asistencia (P-08)
      container.querySelectorAll('.btn-corregir').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idAsist = Number(btn.dataset.asist);
          const nombre = btn.dataset.nombre;
          const horaPrevia = btn.dataset.hora;
          const eraFalta = btn.dataset.falta === '1';

          openModal(
            `
              <h3 class="modal-title">Corregir asistencia</h3>
              <p class="page-subtitle" style="margin-bottom:14px;">Empleado: <strong>${escapeHtml(nombre)}</strong></p>
              <div class="form-field" style="margin-bottom:12px;">
                <label class="form-label" for="corHora">Hora de entrada (24h)</label>
                <input id="corHora" type="time" class="form-input" value="${escapeHtml(horaPrevia || formatTimeHM(turno.hora_inicio))}" ${eraFalta ? 'disabled' : ''} />
              </div>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input id="corFalta" type="checkbox" ${eraFalta ? 'checked' : ''} />
                Marcar como "No asistió" (Falta)
              </label>
              <div class="modal-actions">
                <button type="button" id="btnCancelCor" class="btn btn-secondary">Cancelar</button>
                <button type="button" id="btnSaveCor" class="btn btn-primary">Guardar corrección</button>
              </div>
            `,
            (root) => {
              const chk = root.querySelector('#corFalta');
              const inp = root.querySelector('#corHora');
              chk.addEventListener('change', () => { inp.disabled = chk.checked; });
              root.querySelector('#btnCancelCor').addEventListener('click', closeModal);
              root.querySelector('#btnSaveCor').addEventListener('click', async () => {
                try {
                  const res = await apiRequest(`/api/asistencias/${idAsist}`, {
                    method: 'PUT',
                    body: {
                      no_asistio: chk.checked,
                      hora_entrada: chk.checked ? null : `${inp.value}:00`,
                    },
                  });
                  closeModal();
                  showFlash('success', res.mensaje);
                  await load();
                } catch (err) {
                  showFlash('error', err.message);
                }
              });
            }
          );
        });
      });
    } catch (err) {
      showFlash('error', err.message);
    }
  };

  await load();
}
