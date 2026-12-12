/**
 * Enrutador cliente y control de acceso por rol en navegación (Diseño UI §3.3).
 */
import { apiRequest } from './api.js';
import { closeModal } from './utils.js';
import { renderLoginView } from './views/loginView.js';
import { renderDashboardView } from './views/dashboardView.js';
import { renderEmpleadoFormView } from './views/empleadoFormView.js';
import { renderEmpleadosListView } from './views/empleadosListView.js';
import { renderExpedienteView } from './views/expedienteView.js';
import { renderTurnosView } from './views/turnosView.js';
import { renderPaseListaView } from './views/paseListaView.js';
import { renderSolicitudFormView } from './views/solicitudFormView.js';
import { renderSolicitudesListView } from './views/solicitudesListView.js';
import { renderReportesView } from './views/reportesView.js';
import { renderMiExpedienteView } from './views/miExpedienteView.js';

window.__scpState = {
  user: null,
  flash: null,
};

export function setFlash(type, message) {
  window.__scpState.flash = { type, message };
}

export function consumeFlash() {
  const f = window.__scpState.flash;
  window.__scpState.flash = null;
  return f;
}

export function defaultRouteForRole(rol) {
  if (rol === 'RRHH') return '#/inicio';
  if (rol === 'SUPERVISOR') return '#/pase-lista';
  return '#/mi-expediente';
}

async function ensureSession() {
  if (window.__scpState.user) return window.__scpState.user;
  try {
    const data = await apiRequest('/api/auth/me');
    window.__scpState.user = data.usuario;
    return data.usuario;
  } catch (_) {
    window.__scpState.user = null;
    return null;
  }
}

async function router() {
  closeModal();
  const hash = window.location.hash || '#/login';

  if (hash === '#/login') {
    const user = await ensureSession();
    if (user) {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    renderLoginView();
    return;
  }

  const user = await ensureSession();
  if (!user) {
    window.location.hash = '#/login';
    return;
  }

  const flash = consumeFlash();

  // P-02 Panel principal (solo RR.HH.)
  if (hash === '#/inicio') {
    if (user.rol !== 'RRHH') {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderDashboardView(user, flash);
  }

  // P-03 Alta de empleado (solo RR.HH.)
  if (hash === '#/empleados/nuevo') {
    if (user.rol !== 'RRHH') {
      setFlash('error', 'No tiene permisos para acceder a esta pantalla');
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderEmpleadoFormView(user, flash);
  }

  // P-04 Consulta de empleados (RR.HH. y Supervisor)
  if (hash === '#/empleados') {
    if (!['RRHH', 'SUPERVISOR'].includes(user.rol)) {
      setFlash('error', 'No tiene permisos para consultar este expediente');
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderEmpleadosListView(user, flash);
  }

  // P-05 y P-06 Expediente de empleado
  const expMatch = hash.match(/^#\/empleados\/(\d+)(?:\/(incidencias|solicitudes))?$/);
  if (expMatch) {
    const empId = Number(expMatch[1]);
    const tab = expMatch[2] || 'datos';
    if (user.rol === 'EMPLEADO' && empId !== Number(user.id_empleado)) {
      setFlash('error', 'No tiene permisos para consultar este expediente');
      window.location.hash = '#/mi-expediente';
      return;
    }
    return renderExpedienteView(user, empId, tab, flash);
  }

  // P-07 Configuración de horarios y tolerancias (solo RR.HH.)
  if (hash === '#/turnos') {
    if (user.rol !== 'RRHH') {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderTurnosView(user, flash);
  }

  // P-08 Pase de lista + P-09 Modal cobertura (solo Supervisor)
  if (hash === '#/pase-lista') {
    if (user.rol !== 'SUPERVISOR') {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderPaseListaView(user, flash);
  }

  // P-10 Nueva solicitud (Empleado y Supervisor)
  if (hash === '#/solicitudes/nueva') {
    if (!['EMPLEADO', 'SUPERVISOR'].includes(user.rol)) {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderSolicitudFormView(user, flash);
  }

  // P-11 Bandeja de solicitudes (RR.HH. y Supervisor)
  if (hash === '#/solicitudes') {
    if (!['RRHH', 'SUPERVISOR'].includes(user.rol)) {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderSolicitudesListView(user, flash);
  }

  // P-12 Reportes (solo RR.HH.)
  if (hash === '#/reportes') {
    if (user.rol !== 'RRHH') {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderReportesView(user, flash);
  }

  // P-13 Mi expediente (Empleado)
  if (hash === '#/mi-expediente') {
    if (user.rol !== 'EMPLEADO') {
      window.location.hash = defaultRouteForRole(user.rol);
      return;
    }
    return renderMiExpedienteView(user, flash);
  }

  window.location.hash = defaultRouteForRole(user.rol);
}

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);
