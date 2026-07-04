/**
 * Main Application Entry Point
 */

const App = {
  async init() {
    this.setupTheme();
    this.setupLoginForm();
    this.setupAppShellEvents();

    if (Api.token) {
      try {
        const user = await Api.me();
        await this.onLoginSuccess(user);
      } catch (err) {
        Api.setToken(null);
        this.showLogin();
      }
    } else {
      this.showLogin();
    }
  },

  showLogin() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app').classList.remove('active');
  },

  async onLoginSuccess(user) {
    State.currentUser = user;
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app').classList.add('active');
    this.renderUserInSidebar(user);
    if (State.isAdmin()) document.getElementById('admin-nav-section').style.display = '';
    SocketClient.init();
    refreshNotifBadge();
    try {
      const [commissions, users] = await Promise.all([Api.getCommissions(), Api.getUsers()]);
      State.commissions = commissions;
      State.users = users;
    } catch {}
    Router.init();
    setInterval(refreshNotifBadge, 30000);
  },

  renderUserInSidebar(user) {
    const avatarEl = document.getElementById('sidebar-user-avatar');
    if (avatarEl) {
      if (user.avatar) {
        avatarEl.outerHTML = `<img src="${user.avatar}" class="avatar avatar-md" id="sidebar-user-avatar" alt="">`;
      } else {
        avatarEl.textContent = Utils.initials(user.first_name, user.last_name);
      }
    }
    const nameEl = document.getElementById('sidebar-user-name');
    const roleEl = document.getElementById('sidebar-user-role');
    if (nameEl) nameEl.textContent = Utils.fullName(user);
    if (roleEl) roleEl.textContent = State.roleLabel(user.role);
  },

  setupTheme() {
    document.documentElement.setAttribute('data-theme', State.theme);
    this.updateThemeIcon();
    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      State.theme = State.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', State.theme);
      localStorage.setItem('mrd_theme', State.theme);
      this.updateThemeIcon();
    });
  },

  updateThemeIcon() {
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = State.theme === 'light' ? '🌙' : '☀️';
  },

  setupLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const errorBox = document.getElementById('login-error');
      const submitBtn = document.getElementById('login-submit');
      const submitText = document.getElementById('login-submit-text');
      errorBox.classList.remove('active');
      submitBtn.disabled = true;
      submitText.innerHTML = '<span class="spinner" style="width:14px;height:14px;border-width:2px;display:inline-block"></span>';
      try {
        const loginVal = document.getElementById('login-email').value;
        const { token, user } = await Api.login(loginVal, password);
        Api.setToken(token);
        await this.onLoginSuccess(user);
      } catch (err) {
        document.getElementById('login-error-text').textContent = err.message;
        errorBox.classList.add('active');
      } finally {
        submitBtn.disabled = false;
        submitText.textContent = 'Zaloguj się';
      }
    });
  },

  setupAppShellEvents() {
    document.getElementById('sidebar-toggle-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-scrim').classList.add('active');
    });
    document.getElementById('sidebar-scrim').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-scrim').classList.remove('active');
    });
    document.getElementById('sidebar-user-btn').addEventListener('click', () => this.openUserMenu());
    document.getElementById('notif-btn').addEventListener('click', async (e) => {
      e.stopPropagation();
      const dropdown = document.getElementById('notif-dropdown');
      Dropdown.toggle(e.currentTarget, dropdown);
      if (dropdown.classList.contains('active')) await this.loadNotifications();
    });
    document.getElementById('quick-add-btn').addEventListener('click', () => this.openQuickAdd());
    document.getElementById('open-search-btn').addEventListener('click', () => this.openSearch());
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); this.openSearch(); }
      if (e.key === 'Escape') document.getElementById('search-overlay').classList.remove('active');
    });
    document.getElementById('search-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'search-overlay') e.target.classList.remove('active');
    });
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) searchInput.addEventListener('input', Utils.debounce(async () => {
      await this.performGlobalSearch(searchInput.value);
    }, 300));
  },

  openUserMenu() {
    const u = State.currentUser;
    const overlay = Modal.open(`
      <div class="modal-header">
        <div class="modal-title">Konto</div>
        <button class="icon-btn modal-close-btn">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:20px;padding:16px;background:var(--bg-surface-2);border-radius:var(--radius-lg)">
          ${Utils.avatarHtml(u, 'lg')}
          <div>
            <div style="font-weight:700;font-size:15px">${Utils.escapeHtml(Utils.fullName(u))}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px">${Utils.escapeHtml(u.email)}</div>
            <span class="badge ${State.roleBadgeClass(u.role)} mt-1">${State.roleLabel(u.role)}</span>
          </div>
        </div>
        <button class="btn btn-secondary btn-block mb-2" id="menu-profile-btn">👤 Mój profil</button>
        <button class="btn btn-secondary btn-block mb-2" id="menu-settings-btn">⚙️ Ustawienia</button>
        <div class="divider"></div>
        <button class="btn btn-danger-ghost btn-block" id="menu-logout-btn">🚪 Wyloguj się</button>
      </div>
    `);
    overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
    overlay.querySelector('#menu-profile-btn').onclick = () => { Modal.close(overlay); Router.navigate('members', { userId: u.id }); };
    overlay.querySelector('#menu-settings-btn').onclick = () => { Modal.close(overlay); this.openSettings(); };
    overlay.querySelector('#menu-logout-btn').onclick = async () => {
      try { await Api.logout(); } catch {}
      Api.setToken(null);
      window.location.reload();
    };
  },

  openSettings() {
    const u = State.currentUser;
    const overlay = Modal.open(`
      <div class="modal-header">
        <div class="modal-title">Ustawienia</div>
        <button class="icon-btn modal-close-btn">✕</button>
      </div>
      <div class="modal-body">
        <div class="tabs">
          <div class="tab active" data-tab="profile">Profil</div>
          <div class="tab" data-tab="password">Hasło</div>
        </div>
        <div id="stab-profile">
          <div class="field-row">
            <div class="field"><label class="field-label">Imię</label><input class="field-input" id="s-fname" value="${Utils.escapeHtml(u.first_name||'')}"></div>
            <div class="field"><label class="field-label">Nazwisko</label><input class="field-input" id="s-lname" value="${Utils.escapeHtml(u.last_name||'')}"></div>
          </div>
          <div class="field"><label class="field-label">Telefon</label><input class="field-input" id="s-phone" value="${Utils.escapeHtml(u.phone||'')}"></div>
          <div class="field"><label class="field-label">Stanowisko</label><input class="field-input" id="s-position" value="${Utils.escapeHtml(u.position||'')}"></div>
          <div class="field"><label class="field-label">Bio</label><textarea class="field-textarea" id="s-bio">${Utils.escapeHtml(u.bio||'')}</textarea></div>
          <button class="btn btn-primary btn-block" id="s-save-profile">Zapisz profil</button>
        </div>
        <div id="stab-password" style="display:none">
          <div class="field"><label class="field-label">Aktualne hasło</label><input type="password" class="field-input" id="s-curpass"></div>
          <div class="field"><label class="field-label">Nowe hasło</label><input type="password" class="field-input" id="s-newpass"></div>
          <button class="btn btn-primary btn-block" id="s-save-pass">Zmień hasło</button>
        </div>
      </div>
    `);
    overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
    overlay.querySelectorAll('.tab').forEach(t => {
      t.onclick = () => {
        overlay.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        overlay.querySelector('#stab-profile').style.display = t.dataset.tab === 'profile' ? '' : 'none';
        overlay.querySelector('#stab-password').style.display = t.dataset.tab === 'password' ? '' : 'none';
      };
    });
    overlay.querySelector('#s-save-profile').onclick = async () => {
      try {
        await Api.updateProfile({ first_name: overlay.querySelector('#s-fname').value, last_name: overlay.querySelector('#s-lname').value, phone: overlay.querySelector('#s-phone').value, position: overlay.querySelector('#s-position').value, bio: overlay.querySelector('#s-bio').value });
        State.currentUser = await Api.me();
        this.renderUserInSidebar(State.currentUser);
        Toast.success('Profil zaktualizowany');
        Modal.close(overlay);
      } catch(err) { Toast.error(err.message); }
    };
    overlay.querySelector('#s-save-pass').onclick = async () => {
      try {
        await Api.changePassword({ current_password: overlay.querySelector('#s-curpass').value, new_password: overlay.querySelector('#s-newpass').value });
        Toast.success('Hasło zmienione');
        Modal.close(overlay);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async loadNotifications() {
    const dropdown = document.getElementById('notif-dropdown');
    dropdown.innerHTML = '<div style="padding:20px;text-align:center"><div class="spinner" style="margin:0 auto"></div></div>';
    try {
      const notifs = await Api.getNotifications();
      if (!notifs.length) { dropdown.innerHTML = `<div style="padding:30px 16px;text-align:center;color:var(--text-tertiary);font-size:13px">Brak powiadomień 🔕</div>`; return; }
      dropdown.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid var(--border-subtle)">
          <strong style="font-size:13px">Powiadomienia</strong>
          <button class="btn btn-ghost btn-sm" id="mark-all-btn">Przeczytaj wszystkie</button>
        </div>
        ${notifs.slice(0,15).map(n => `<div class="dropdown-item" style="flex-direction:column;align-items:flex-start;gap:2px;${n.is_read?'opacity:0.55':''}" data-nid="${n.id}"><div style="font-weight:600;font-size:12.5px">${Utils.escapeHtml(n.title)}</div><div style="font-size:11.5px;color:var(--text-secondary)">${Utils.escapeHtml(n.message||'')}</div><div style="font-size:10.5px;color:var(--text-tertiary)">${Utils.relativeTime(n.created_at)}</div></div>`).join('')}
      `;
      dropdown.querySelector('#mark-all-btn').onclick = async (e) => { e.stopPropagation(); await Api.markAllNotifRead(); refreshNotifBadge(); await this.loadNotifications(); };
      dropdown.querySelectorAll('[data-nid]').forEach(el => { el.onclick = async () => { await Api.markNotifRead(el.dataset.nid); el.style.opacity='0.55'; refreshNotifBadge(); }; });
    } catch(err) { dropdown.innerHTML = `<div style="padding:20px;text-align:center;color:var(--danger);font-size:12.5px">${err.message}</div>`; }
  },

  openQuickAdd() {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Szybkie akcje</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="quick-actions">
          <div class="quick-action" id="qa-task"><div class="quick-action__icon">✅</div><div class="quick-action__label">Nowe zadanie</div></div>
          <div class="quick-action" id="qa-event"><div class="quick-action__icon">📅</div><div class="quick-action__label">Wydarzenie</div></div>
          <div class="quick-action" id="qa-doc"><div class="quick-action__icon">📁</div><div class="quick-action__label">Dokument</div></div>
          <div class="quick-action" id="qa-note"><div class="quick-action__icon">📝</div><div class="quick-action__label">Notatka</div></div>
          <div class="quick-action" id="qa-vote"><div class="quick-action__icon">🗳️</div><div class="quick-action__label">Głosowanie</div></div>
          <div class="quick-action" id="qa-resolution"><div class="quick-action__icon">📜</div><div class="quick-action__label">Uchwała</div></div>
          <div class="quick-action" id="qa-msg"><div class="quick-action__icon">💬</div><div class="quick-action__label">Wiadomość</div></div>
          <div class="quick-action" id="qa-member"><div class="quick-action__icon">👥</div><div class="quick-action__label">Radni</div></div>
        </div>
      </div>
    `);
    overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
    const go = (route, fn) => { Modal.close(overlay); Router.navigate(route); if(fn) setTimeout(fn, 300); };
    overlay.querySelector('#qa-task').onclick = () => go('tasks', () => window.TasksModule?.openCreateModal?.());
    overlay.querySelector('#qa-event').onclick = () => go('calendar', () => window.CalendarModule?.openCreateModal?.());
    overlay.querySelector('#qa-doc').onclick = () => go('documents', () => window.DocumentsModule?.openUploadModal?.());
    overlay.querySelector('#qa-note').onclick = () => go('notes');
    overlay.querySelector('#qa-vote').onclick = () => go('votes', () => window.VotesModule?.openCreateModal?.());
    overlay.querySelector('#qa-resolution').onclick = () => go('resolutions', () => window.ResolutionsModule?.openCreateModal?.());
    overlay.querySelector('#qa-msg').onclick = () => go('chat');
    overlay.querySelector('#qa-member').onclick = () => go('members');
  },

  openSearch() {
    const overlay = document.getElementById('search-overlay');
    overlay.classList.add('active');
    const input = document.getElementById('global-search-input');
    input.value = '';
    document.getElementById('global-search-results').innerHTML = `<div class="empty-state" style="padding:30px"><div class="empty-state__text">Zacznij pisać, aby wyszukać...</div></div>`;
    setTimeout(() => input.focus(), 80);
  },

  async performGlobalSearch(query) {
    const results = document.getElementById('global-search-results');
    if (!query || query.length < 2) { results.innerHTML = `<div class="empty-state" style="padding:30px"><div class="empty-state__text">Wpisz minimum 2 znaki</div></div>`; return; }
    try {
      const data = await Api.search(query);
      const sections = [
        { key: 'users', label: 'Osoby', icon: '👤', route: 'members', render: u => Utils.fullName(u) },
        { key: 'tasks', label: 'Zadania', icon: '✅', route: 'tasks', render: t => t.title },
        { key: 'documents', label: 'Dokumenty', icon: '📁', route: 'documents', render: d => d.title },
        { key: 'events', label: 'Wydarzenia', icon: '📅', route: 'calendar', render: e => e.title },
        { key: 'resolutions', label: 'Uchwały', icon: '📜', route: 'resolutions', render: r => r.title },
        { key: 'notes', label: 'Notatki', icon: '📝', route: 'notes', render: n => `${n.icon||'📄'} ${n.title}` },
        { key: 'messages', label: 'Wiadomości', icon: '💬', route: 'chat', render: m => `${m.first_name}: ${m.content}` },
      ];
      let html = ''; let hasAny = false;
      for (const s of sections) {
        const items = data[s.key] || [];
        if (!items.length) continue;
        hasAny = true;
        html += `<div style="margin-bottom:12px"><div style="font-size:10.5px;font-weight:700;text-transform:uppercase;color:var(--text-tertiary);padding:0 12px;margin-bottom:4px">${s.label}</div>`;
        for (const item of items) {
          html += `<div class="dropdown-item" style="cursor:pointer" data-route="${s.route}"><span>${s.icon}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${Utils.escapeHtml(s.render(item))}</span></div>`;
        }
        html += '</div>';
      }
      results.innerHTML = hasAny ? html : `<div class="empty-state" style="padding:30px"><div class="empty-state__icon">🔍</div><div class="empty-state__text">Brak wyników dla "${Utils.escapeHtml(query)}"</div></div>`;
      results.querySelectorAll('[data-route]').forEach(el => {
        el.onclick = () => { document.getElementById('search-overlay').classList.remove('active'); Router.navigate(el.dataset.route); };
      });
    } catch(err) { results.innerHTML = `<div class="empty-state" style="padding:30px;color:var(--danger)">${err.message}</div>`; }
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
