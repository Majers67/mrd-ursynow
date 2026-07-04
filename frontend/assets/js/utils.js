/**
 * Utility Functions
 */

const Utils = {
  initials(firstName, lastName) {
    return `${(firstName || '?')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();
  },

  fullName(user) {
    if (!user) return 'Nieznany';
    return `${user.first_name || ''} ${user.last_name || ''}`.trim();
  },

  avatarHtml(user, size = 'md') {
    if (user && user.avatar) {
      return `<img src="${user.avatar}" class="avatar avatar-${size}" alt="${this.fullName(user)}">`;
    }
    const initials = user ? this.initials(user.first_name, user.last_name) : '?';
    return `<div class="avatar avatar-${size}">${initials}</div>`;
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  },

  formatDate(dateStr, opts = {}) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const defaults = { day: 'numeric', month: 'short', year: 'numeric' };
    return d.toLocaleDateString('pl-PL', { ...defaults, ...opts });
  },

  formatDateTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  },

  formatTime(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  },

  relativeTime(dateStr) {
    if (!dateStr) return '';
    const now = new Date();
    const d = new Date(dateStr);
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHr / 24);

    if (diffMin < 1) return 'przed chwilą';
    if (diffMin < 60) return `${diffMin} min temu`;
    if (diffHr < 24) return `${diffHr} godz. temu`;
    if (diffDay < 7) return `${diffDay} dni temu`;
    return this.formatDate(dateStr);
  },

  monthNamePl(monthIndex) {
    const months = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
    return months[monthIndex];
  },

  monthShortPl(monthIndex) {
    const months = ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'];
    return months[monthIndex];
  },

  weekdaysPl() {
    return ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd'];
  },

  fileIcon(mimeType) {
    if (!mimeType) return '📄';
    if (mimeType.includes('pdf')) return '📕';
    if (mimeType.includes('image')) return '🖼️';
    if (mimeType.includes('word') || mimeType.includes('document')) return '📘';
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return '📗';
    if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return '📙';
    if (mimeType.includes('zip') || mimeType.includes('compressed')) return '🗜️';
    if (mimeType.includes('video')) return '🎬';
    if (mimeType.includes('audio')) return '🎵';
    return '📄';
  },

  fileSize(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
    return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  },

  priorityLabel(p) {
    return { low: 'Niski', medium: 'Średni', high: 'Wysoki', urgent: 'Pilny' }[p] || p;
  },

  priorityColor(p) {
    return { low: '#94A3B8', medium: '#3B82F6', high: '#F59E0B', urgent: '#EF4444' }[p] || '#3B82F6';
  },

  statusLabel(s) {
    return {
      todo: 'Do zrobienia', in_progress: 'W trakcie', review: 'Weryfikacja', done: 'Zrobione',
      draft: 'Projekt', opinion: 'Opinia', amendment: 'Poprawki', voting: 'Do głosowania', accepted: 'Przyjęta', rejected: 'Odrzucona',
      open: 'Otwarte', closed: 'Zamknięte'
    }[s] || s;
  },

  debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  generateId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  },

  isOverdue(dateStr) {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  },

  greeting() {
    const hour = new Date().getHours();
    if (hour < 5) return 'Dobranoc';
    if (hour < 12) return 'Dzień dobry';
    if (hour < 18) return 'Dzień dobry';
    return 'Dobry wieczór';
  }
};
