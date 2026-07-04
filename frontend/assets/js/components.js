/**
 * Reusable UI Components — Toast / Modal / Dropdown / Confirm
 */

const Toast = {
  show(message, type = 'info', title = null) {
    const container = document.getElementById('toast-container');
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span class="toast__icon">${icons[type] || icons.info}</span>
      <div class="toast__text">
        ${title ? `<div class="toast__title">${Utils.escapeHtml(title)}</div>` : ''}
        <div>${Utils.escapeHtml(message)}</div>
      </div>
    `;
    container.appendChild(el);

    setTimeout(() => {
      el.classList.add('closing');
      setTimeout(() => el.remove(), 200);
    }, 4000);
  },
  success(msg, title) { this.show(msg, 'success', title); },
  error(msg, title) { this.show(msg, 'error', title); },
  warning(msg, title) { this.show(msg, 'warning', title); },
  info(msg, title) { this.show(msg, 'info', title); }
};

const Modal = {
  open(html, options = {}) {
    const root = document.getElementById('modal-root');
    const size = options.size || '';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal ${size}">${html}</div>`;
    root.appendChild(overlay);

    requestAnimationFrame(() => overlay.classList.add('active'));

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && options.closeOnOverlay !== false) {
        Modal.close(overlay);
      }
    });

    const escHandler = (e) => {
      if (e.key === 'Escape') {
        Modal.close(overlay);
        document.removeEventListener('keydown', escHandler);
      }
    };
    document.addEventListener('keydown', escHandler);

    return overlay;
  },

  close(overlay) {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 200);
  },

  closeAll() {
    document.querySelectorAll('.modal-overlay').forEach(o => this.close(o));
  },

  confirm(title, message, onConfirm, options = {}) {
    const danger = options.danger !== false;
    const overlay = this.open(`
      <div class="modal-header">
        <div class="modal-title">${Utils.escapeHtml(title)}</div>
        <button class="icon-btn modal-close-btn">✕</button>
      </div>
      <div class="modal-body">
        <p style="font-size:13.5px; color:var(--text-secondary); line-height:1.6">${Utils.escapeHtml(message)}</p>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-cancel-btn">Anuluj</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} modal-confirm-btn">${options.confirmText || 'Potwierdź'}</button>
      </div>
    `, { size: '' });

    overlay.querySelector('.modal-close-btn').onclick = () => this.close(overlay);
    overlay.querySelector('.modal-cancel-btn').onclick = () => this.close(overlay);
    overlay.querySelector('.modal-confirm-btn').onclick = () => {
      onConfirm();
      this.close(overlay);
    };
  }
};

const Dropdown = {
  activeDropdown: null,

  toggle(triggerEl, menuEl) {
    if (this.activeDropdown && this.activeDropdown !== menuEl) {
      this.activeDropdown.classList.remove('active');
    }
    menuEl.classList.toggle('active');
    this.activeDropdown = menuEl.classList.contains('active') ? menuEl : null;
  },

  closeAll() {
    document.querySelectorAll('.dropdown-menu.active').forEach(m => m.classList.remove('active'));
    this.activeDropdown = null;
  }
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown')) {
    Dropdown.closeAll();
  }
});

// Confetti-style loading skeleton helper
function skeletonCard() {
  return `<div class="card" style="height:90px"><div class="skeleton" style="height:14px;width:60%;margin-bottom:10px"></div><div class="skeleton" style="height:10px;width:40%"></div></div>`;
}
