/**
 * P-03 Alta de empleado (RF-01.1, Diseño UI §3.4.3).
 * Formulario organizado en pestañas «Datos personales» y «Datos laborales».
 */
import { apiRequest } from '../api.js';
import { renderLayout, showFlash } from '../layout.js';
import { escapeHtml, getTodayISO } from '../utils.js';
import { setFlash } from '../app.js';

export async function renderEmpleadoFormView(user, flash) {
  const container = renderLayout({
    user,
    activeMenu: 'empleados',
    flash,
    contentHtml: '<p class="page-subtitle">Cargando formulario...</p>',
  });

  try {
    const [turnos, departamentos] = await Promise.all([
      apiRequest('/api/turnos'),
      apiRequest('/api/empleados/departamentos'),
    ]);

    let activeTab = 'personales';
    const formState = {
      numero_empleado: '',
      curp: '',
      nombres: '',
      apellidos: '',
      fecha_nacimiento: '',
      fecha_ingreso: getTodayISO(),
      departamento: departamentos[0] || 'Inyección',
      id_turno: turnos[0] ? String(turnos[0].id_turno) : '',
      usuario: '',
      contrasena: '',
      rol: 'EMPLEADO',
    };
    let fieldErrors = {};

    const syncInputs = () => {
      container.querySelectorAll('[data-field]').forEach((el) => {
        formState[el.dataset.field] = el.value;
      });
    };

    const draw = () => {
      const errHtml = (key) =>
        fieldErrors[key] ? `<div class="field-error">&#9888; ${escapeHtml(fieldErrors[key])}</div>` : '';
      const errCls = (key) => (fieldErrors[key] ? 'is-error' : '');

      container.innerHTML = `
        <div class="page-header">
          <div>
            <h1 class="page-title">Alta de empleado</h1>
            <p class="page-subtitle">Los campos marcados con * son obligatorios</p>
          </div>
        </div>

        <div class="tabs" role="tablist">
          <button type="button" id="tabPersonales" class="tab-btn ${activeTab === 'personales' ? 'active' : ''}">Datos personales</button>
          <button type="button" id="tabLaborales" class="tab-btn ${activeTab === 'laborales' ? 'active' : ''}">Datos laborales</button>
        </div>

        <form id="altaEmpleadoForm" novalidate>
          ${
            activeTab === 'personales'
              ? `
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="numero_empleado">Número de empleado *</label>
                <input id="numero_empleado" data-field="numero_empleado" class="form-input ${errCls('numero_empleado')}" value="${escapeHtml(formState.numero_empleado)}" placeholder="Ej. EMP-1095" />
                ${errHtml('numero_empleado')}
              </div>
              <div class="form-field">
                <label class="form-label" for="curp">CURP *</label>
                <input id="curp" data-field="curp" maxlength="18" class="form-input ${errCls('curp')}" value="${escapeHtml(formState.curp)}" placeholder="18 caracteres" />
                ${errHtml('curp')}
              </div>
              <div class="form-field">
                <label class="form-label" for="nombres">Nombre(s) *</label>
                <input id="nombres" data-field="nombres" class="form-input ${errCls('nombres')}" value="${escapeHtml(formState.nombres)}" placeholder="Escriba el nombre" />
                ${errHtml('nombres')}
              </div>
              <div class="form-field">
                <label class="form-label" for="apellidos">Apellidos *</label>
                <input id="apellidos" data-field="apellidos" class="form-input ${errCls('apellidos')}" value="${escapeHtml(formState.apellidos)}" placeholder="Escriba los apellidos" />
                ${errHtml('apellidos')}
              </div>
              <div class="form-field">
                <label class="form-label" for="fecha_nacimiento">Fecha de nacimiento</label>
                <input id="fecha_nacimiento" data-field="fecha_nacimiento" type="date" class="form-input" value="${escapeHtml(formState.fecha_nacimiento)}" />
              </div>
            </div>
          `
              : `
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="fecha_ingreso">Fecha de ingreso *</label>
                <input id="fecha_ingreso" data-field="fecha_ingreso" type="date" class="form-input ${errCls('fecha_ingreso')}" value="${escapeHtml(formState.fecha_ingreso)}" />
                ${errHtml('fecha_ingreso')}
              </div>
              <div class="form-field">
                <label class="form-label" for="departamento">Departamento *</label>
                <select id="departamento" data-field="departamento" class="form-select ${errCls('departamento')}">
                  ${departamentos
                    .map(
                      (d) => `<option value="${escapeHtml(d)}" ${formState.departamento === d ? 'selected' : ''}>${escapeHtml(d)}</option>`
                    )
                    .join('')}
                </select>
                ${errHtml('departamento')}
              </div>
              <div class="form-field">
                <label class="form-label" for="id_turno">Turno *</label>
                <select id="id_turno" data-field="id_turno" class="form-select ${errCls('id_turno')}">
                  ${turnos
                    .map(
                      (t) =>
                        `<option value="${t.id_turno}" ${String(t.id_turno) === String(formState.id_turno) ? 'selected' : ''}>${escapeHtml(t.tipo)} (${t.hora_inicio.slice(0, 5)})</option>`
                    )
                    .join('')}
                </select>
                ${errHtml('id_turno')}
              </div>
              <div class="form-field">
                <label class="form-label">Estado</label>
                <input class="form-input" value="Activo" disabled />
              </div>
              <div class="form-field">
                <label class="form-label" for="usuario">Usuario de acceso *</label>
                <input id="usuario" data-field="usuario" class="form-input ${errCls('usuario')}" value="${escapeHtml(formState.usuario)}" placeholder="Ej. jperez" />
                ${errHtml('usuario')}
              </div>
              <div class="form-field">
                <label class="form-label" for="rol">Rol de acceso *</label>
                <select id="rol" data-field="rol" class="form-select ${errCls('rol')}">
                  <option value="EMPLEADO" ${formState.rol === 'EMPLEADO' ? 'selected' : ''}>Empleado</option>
                  <option value="SUPERVISOR" ${formState.rol === 'SUPERVISOR' ? 'selected' : ''}>Supervisor</option>
                  <option value="RRHH" ${formState.rol === 'RRHH' ? 'selected' : ''}>RR.HH.</option>
                </select>
                ${errHtml('rol')}
              </div>
              <div class="form-field">
                <label class="form-label" for="contrasena">Contraseña inicial *</label>
                <input id="contrasena" data-field="contrasena" type="password" class="form-input ${errCls('contrasena')}" value="${escapeHtml(formState.contrasena)}" placeholder="Mínimo 6 caracteres" />
                ${errHtml('contrasena')}
              </div>
            </div>
          `
          }

          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Guardar</button>
            <a href="#/empleados" class="btn btn-secondary">Cancelar</a>
          </div>
        </form>
      `;

      document.getElementById('tabPersonales').addEventListener('click', () => {
        syncInputs();
        activeTab = 'personales';
        draw();
      });
      document.getElementById('tabLaborales').addEventListener('click', () => {
        syncInputs();
        activeTab = 'laborales';
        draw();
      });

      document.getElementById('altaEmpleadoForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        syncInputs();
        fieldErrors = {};

        // Validación en cliente para campos obligatorios (RF-01.1)
        if (!formState.numero_empleado.trim()) fieldErrors.numero_empleado = 'Este campo es obligatorio';
        if (!formState.curp.trim()) fieldErrors.curp = 'Este campo es obligatorio';
        if (!formState.nombres.trim()) fieldErrors.nombres = 'Este campo es obligatorio';
        if (!formState.apellidos.trim()) fieldErrors.apellidos = 'Este campo es obligatorio';
        if (!formState.fecha_ingreso) fieldErrors.fecha_ingreso = 'Este campo es obligatorio';
        if (!formState.departamento) fieldErrors.departamento = 'Este campo es obligatorio';
        if (!formState.id_turno) fieldErrors.id_turno = 'Este campo es obligatorio';
        if (!formState.usuario.trim()) fieldErrors.usuario = 'Este campo es obligatorio';
        if (!formState.contrasena) fieldErrors.contrasena = 'Este campo es obligatorio';

        if (Object.keys(fieldErrors).length > 0) {
          const personalKeys = ['numero_empleado', 'curp', 'nombres', 'apellidos'];
          activeTab = personalKeys.some((k) => fieldErrors[k]) ? 'personales' : 'laborales';
          showFlash('error', 'Revise los campos obligatorios marcados en rojo.');
          draw();
          return;
        }

        try {
          const res = await apiRequest('/api/empleados', {
            method: 'POST',
            body: {
              numero_empleado: formState.numero_empleado.trim(),
              curp: formState.curp.trim(),
              nombre: `${formState.nombres.trim()} ${formState.apellidos.trim()}`.trim(),
              fecha_nacimiento: formState.fecha_nacimiento || null,
              fecha_ingreso: formState.fecha_ingreso,
              departamento: formState.departamento,
              id_turno: Number(formState.id_turno),
              usuario: formState.usuario.trim(),
              contrasena: formState.contrasena,
              rol: formState.rol,
            },
          });
          setFlash('success', res.mensaje);
          window.location.hash = `#/empleados/${res.empleado.id_empleado}`;
        } catch (err) {
          fieldErrors = err.fields || {};
          if (fieldErrors.numero_empleado || fieldErrors.curp) activeTab = 'personales';
          else if (fieldErrors.usuario || fieldErrors.contrasena) activeTab = 'laborales';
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
