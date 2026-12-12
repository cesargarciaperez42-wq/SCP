/**
 * Utilidades de presentación: escape HTML, fechas dd/mm/aaaa, hora 24h, badges y modales.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDateDMY(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function formatTimeHM(timeStr) {
  if (!timeStr) return '—';
  return String(timeStr).slice(0, 5);
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function renderBadge(estado) {
  const map = {
    Activo: ['badge-success', 'Activo'],
    Inactivo: ['badge-neutral', 'Inactivo'],
    ASISTENCIA: ['badge-success', 'Asistencia'],
    RETARDO: ['badge-warning', 'Retardo'],
    FALTA_INJUSTIFICADA: ['badge-error', 'Falta injustificada'],
    FALTA_JUSTIFICADA: ['badge-success', 'Falta justificada'],
    PENDIENTE: ['badge-warning', 'Pendiente'],
    APROBADA: ['badge-success', 'Aprobada'],
    RECHAZADA: ['badge-error', 'Rechazada'],
    Retardo: ['badge-warning', 'Retardo'],
    'Falta injustificada': ['badge-error', 'Falta injustificada'],
    'Falta justificada': ['badge-success', 'Falta justificada'],
    Permiso: ['badge-info', 'Permiso'],
    Suspensión: ['badge-error', 'Suspensión'],
    'Pase de lista cerrado': ['badge-success', 'Pase de lista cerrado'],
    'En progreso': ['badge-warning', 'En progreso'],
    'Por iniciar': ['badge-neutral', 'Por iniciar'],
  };
  const [cls, label] = map[estado] || ['badge-neutral', estado || 'Sin registrar'];
  return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
}

export function renderAlert(type, message) {
  if (!message) return '';
  const icons = {
    success: '&#10003;',
    error: '&#9888;',
    info: '&#9432;',
    neutral: '&#9432;',
  };
  return `<div class="alert alert-${type}" role="alert"><span>${icons[type] || ''}</span><span>${escapeHtml(message)}</span></div>`;
}

export function openModal(html, onBind) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-box">${html}</div>`;
  root.classList.remove('hidden');
  if (onBind) onBind(root);
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.innerHTML = '';
}

export function openConfirmModal({ title, message, confirmLabel = 'Confirmar', danger = true, onConfirm }) {
  openModal(
    `
      <h3 class="modal-title">${escapeHtml(title)}</h3>
      <p style="margin:0;color:#333;">${escapeHtml(message)}</p>
      <div class="modal-actions">
        <button type="button" id="modalCancel" class="btn btn-secondary">Cancelar</button>
        <button type="button" id="modalConfirm" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${escapeHtml(confirmLabel)}</button>
      </div>
    `,
    (root) => {
      root.querySelector('#modalCancel').addEventListener('click', closeModal);
      root.querySelector('#modalConfirm').addEventListener('click', async () => {
        closeModal();
        await onConfirm();
      });
    }
  );
}
