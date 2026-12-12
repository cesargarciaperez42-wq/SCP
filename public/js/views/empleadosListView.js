/**
 * P-04 Consulta de empleados (RF-01.2, Diseño UI §3.4.4).
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, renderBadge, renderAlert } from '../utils.js';

export async function renderEmpleadosListView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'empleados',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando empleados...</p>',
  });

  try {
    const [turnos, departamentos] = await Promise.all([
      apiRequest('/api/turnos'),
      apiRequest('/api/empleados/departamentos'),
    ]);

    const filters = {
      buscar: '',
      turno: user.rol === 'SUPERVISOR' ? String(user.id_turno) : '',
      departamento: '',
      estado: 'Todos',
      page: 1,
      limit: 10,
    };

    const loadAndRender = async () => {
      const qs = new URLSearchParams();
      if (filters.buscar) qs.set('buscar', filters.buscar);
      if (filters.turno) qs.set('turno', filters.turno);
      if (filters.departamento) qs.set('departamento', filters.departamento);
      if (filters.estado) qs.set('estado', filters.estado);
      qs.set('page', String(filters.page));
      qs.set('limit', String(filters.limit));

      const data = await apiRequest(`/api/empleados?${qs.toString()}`);
      const totalPages = Math.max(1, Math.ceil(data.total / data.limit));

      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">${user.rol === 'SUPERVISOR' ? 'Empleados de mi turno' : 'Empleados'}</h1>
            <p class="page-subtitle">Consulta de expedientes del personal de planta${user.rol === 'SUPERVISOR' ? ` · Turno ${escapeHtml(user.turno_tipo)}` : ''}</p>
          </div>
          ${user.rol === 'RRHH' ? '<a href="#/empleados/nuevo" class="btn btn-primary">+ Nuevo empleado</a>' : ''}
        </div>

        <div class="filter-bar">
          <div class="form-field">
            <label class="form-label" for="fBuscar">Buscar</label>
            <input id="fBuscar" class="form-input" placeholder="Nombre o número de empleado" value="${escapeHtml(filters.buscar)}" />
          </div>
          ${
            user.rol === 'RRHH'
              ? `<div class="form-field">
                  <label class="form-label" for="fTurno">Turno</label>
                  <select id="fTurno" class="form-select">
                    <option value="">Todos</option>
                    ${turnos
                      .map(
                        (t) => `<option value="${t.id_turno}" ${String(t.id_turno) === filters.turno ? 'selected' : ''}>${escapeHtml(t.tipo)}</option>`
                      )
                      .join('')}
                  </select>
                </div>`
              : ''
          }
          <div class="form-field">
            <label class="form-label" for="fDepto">Departamento</label>
            <select id="fDepto" class="form-select">
              <option value="">Todos</option>
              ${departamentos
                .map(
                  (d) => `<option value="${escapeHtml(d)}" ${filters.departamento === d ? 'selected' : ''}>${escapeHtml(d)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="fEstado">Estado</label>
            <select id="fEstado" class="form-select">
              <option value="Todos" ${filters.estado === 'Todos' ? 'selected' : ''}>Activo e Inactivo</option>
              <option value="Activo" ${filters.estado === 'Activo' ? 'selected' : ''}>Activo</option>
              <option value="Inactivo" ${filters.estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
            </select>
          </div>
          <div>
            <button type="button" id="btnFiltrar" class="btn btn-primary" style="width:100%;">Buscar</button>
          </div>
        </div>

        ${
          data.rows.length === 0
            ? renderAlert('neutral', 'Sin resultados para los filtros seleccionados')
            : `
          <div class="table-wrap">
            <table class="scp-table">
              <thead>
                <tr>
                  <th>No. empleado</th>
                  <th>Nombre</th>
                  <th>Departamento</th>
                  <th>Turno</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${data.rows
                  .map(
                    (emp) => `
                  <tr>
                    <td><strong>${escapeHtml(emp.numero_empleado)}</strong></td>
                    <td>${escapeHtml(emp.nombre)}</td>
                    <td>${escapeHtml(emp.departamento)}</td>
                    <td>${escapeHtml(emp.turno_tipo)}</td>
                    <td>${renderBadge(emp.estado)}</td>
                    <td><a href="#/empleados/${emp.id_empleado}" style="font-weight:700;">Ver expediente</a></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <div class="pagination">
            <span>Mostrando ${data.rows.length} de ${data.total} empleados · Página ${data.page} de ${totalPages}</span>
            <div style="display:flex;gap:8px;">
              <button type="button" id="btnPrev" class="btn btn-secondary btn-sm" ${data.page <= 1 ? 'disabled' : ''}>Anterior</button>
              <button type="button" id="btnNext" class="btn btn-secondary btn-sm" ${data.page >= totalPages ? 'disabled' : ''}>Siguiente</button>
            </div>
          </div>
        `
        }
      `;

      const applyFilters = () => {
        filters.buscar = document.getElementById('fBuscar').value.trim();
        const tEl = document.getElementById('fTurno');
        if (tEl) filters.turno = tEl.value;
        filters.departamento = document.getElementById('fDepto').value;
        filters.estado = document.getElementById('fEstado').value;
        filters.page = 1;
        loadAndRender();
      };

      document.getElementById('btnFiltrar').addEventListener('click', applyFilters);
      document.getElementById('fBuscar').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') applyFilters();
      });
      const prevBtn = document.getElementById('btnPrev');
      const nextBtn = document.getElementById('btnNext');
      if (prevBtn) prevBtn.addEventListener('click', () => { filters.page -= 1; loadAndRender(); });
      if (nextBtn) nextBtn.addEventListener('click', () => { filters.page += 1; loadAndRender(); });
    };

    await loadAndRender();
  } catch (err) {
    showFlash('error', err.message);
  }
}
