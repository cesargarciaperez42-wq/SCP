/**
 * Estructura general de pantalla compartida por P-02 a P-13 (Diseño UI §3.2.4, §3.3.2).
 */
import { escapeHtml, renderAlert } from './utils.js';
import { apiRequest } from './api.js';

const MENUS_POR_ROL = {
  RRHH: [
    { id: 'inicio', label: 'Inicio', hash: '#/inicio' },
    { id: 'empleados', label: 'Empleados', hash: '#/empleados' },
    { id: 'turnos', label: 'Turnos y horarios', hash: '#/turnos' },
    { id: 'solicitudes', label: 'Solicitudes', hash: '#/solicitudes' },
    { id: 'reportes', label: 'Reportes', hash: '#/reportes' },
  ],
  SUPERVISOR: [
    { id: 'pase-lista', label: 'Pase de lista', hash: '#/pase-lista' },
    { id: 'empleados', label: 'Empleados de mi turno', hash: '#/empleados' },
    { id: 'solicitudes', label: 'Solicitudes', hash: '#/solicitudes' },
  ],
  EMPLEADO: [
    { id: 'mi-expediente', label: 'Mi expediente', hash: '#/mi-expediente' },
    { id: 'nueva-solicitud', label: 'Nueva solicitud', hash: '#/solicitudes/nueva' },
  ],
};

const ROL_ETIQUETA = {
  RRHH: 'RR.HH.',
  SUPERVISOR: 'Supervisor',
  EMPLEADO: 'Empleado',
};

export function renderLayout({ user, activeMenu, flash, contentHtml }) {
  const menu = MENUS_POR_ROL[user.rol] || [];
  const app = document.getElementById('app');

  app.innerHTML = `
    <div class="scp-shell">
      <header class="scp-topbar">
        <div class="scp-brand">
          <span class="scp-logo-pill">SCP</span>
          <span>Sistema de Control de Personal</span>
        </div>
        <div class="scp-user-bar">
          <span>${escapeHtml(user.nombre)}</span>
          <span class="scp-role-pill">${escapeHtml(ROL_ETIQUETA[user.rol] || user.rol)}</span>
          <button type="button" id="btnLogout" class="scp-btn-logout">Cerrar sesión</button>
        </div>
      </header>
      <div class="scp-body">
        <nav class="scp-sidebar" aria-label="Menú principal">
          ${menu
            .map(
              (item) => `
              <a href="${item.hash}" class="scp-nav-link ${item.id === activeMenu ? 'active' : ''}">
                ${escapeHtml(item.label)}
              </a>
            `
            )
            .join('')}
        </nav>
        <main class="scp-main">
          <div id="flash-zone">${flash ? renderAlert(flash.type, flash.message) : ''}</div>
          <div id="view-content">${contentHtml}</div>
        </main>
      </div>
      <footer class="scp-footer">
        <span>Sistema de Control de Personal — Poliplast Industrial S.A. de C.V.</span>
        <span>SCP v1.0 · Intranet</span>
      </footer>
    </div>
  `;

  document.getElementById('btnLogout').addEventListener('click', async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch (_) {
      // Continuar al login incluso si la sesión ya expiró
    }
    window.__scpState.user = null;
    window.location.hash = '#/login';
  });

  return document.getElementById('view-content');
}

export function showFlash(type, message) {
  const zone = document.getElementById('flash-zone');
  if (zone) {
    zone.innerHTML = renderAlert(type, message);
  }
}
