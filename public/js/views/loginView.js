/**
 * P-01 Inicio de sesión (RF-06, Diseño UI §3.4.1).
 */
import { apiRequest } from '../api.js';
import { renderAlert } from '../utils.js';
import { defaultRouteForRole } from '../app.js';

export function renderLoginView() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="login-page">
      <div class="login-top-strip"></div>
      <div class="login-center">
        <div class="login-card">
          <div style="text-align:center;margin-bottom:20px;">
            <span class="scp-logo-pill" style="background:#241A61;color:#fff;font-size:16px;padding:5px 14px;">SCP</span>
            <h1 class="page-title" style="margin-top:12px;">Sistema de Control de Personal</h1>
            <p class="page-subtitle">Acceso para personal autorizado</p>
          </div>
          <div id="login-error"></div>
          <form id="loginForm" novalidate>
            <div class="form-field" style="margin-bottom:14px;">
              <label class="form-label" for="usuario">Usuario</label>
              <input id="usuario" name="usuario" type="text" class="form-input" autocomplete="username" required />
            </div>
            <div class="form-field" style="margin-bottom:18px;">
              <label class="form-label" for="contrasena">Contraseña</label>
              <div class="input-group">
                <input id="contrasena" name="contrasena" type="password" class="form-input" autocomplete="current-password" required />
                <button type="button" id="togglePass" class="btn btn-secondary btn-sm">Mostrar</button>
              </div>
              <small style="color:#5F5F5F;margin-top:5px;">Por seguridad no se indica cuál de los dos datos es incorrecto.</small>
            </div>
            <button type="submit" id="btnLogin" class="btn btn-primary" style="width:100%;">Iniciar sesión</button>
          </form>
        </div>
      </div>
      <footer class="scp-footer">
        <span>Sistema de Control de Personal</span>
        <span>Red interna · Uso exclusivo de la empresa</span>
      </footer>
    </div>
  `;

  const passInput = document.getElementById('contrasena');
  const toggleBtn = document.getElementById('togglePass');
  toggleBtn.addEventListener('click', () => {
    const isPass = passInput.type === 'password';
    passInput.type = isPass ? 'text' : 'password';
    toggleBtn.textContent = isPass ? 'Ocultar' : 'Mostrar';
  });

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = document.getElementById('login-error');
    const btn = document.getElementById('btnLogin');
    errorBox.innerHTML = '';

    const usuario = document.getElementById('usuario').value.trim();
    const contrasena = passInput.value;

    btn.disabled = true;
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { usuario, contrasena },
      });
      window.__scpState.user = data.usuario;
      window.location.hash = defaultRouteForRole(data.usuario.rol);
    } catch (err) {
      errorBox.innerHTML = renderAlert('error', err.message);
    } finally {
      btn.disabled = false;
    }
  });
}
