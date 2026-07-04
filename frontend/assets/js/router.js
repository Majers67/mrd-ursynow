/**
 * SPA Router — handles navigation between modules
 */

const Router = {
  routes: {
    dashboard: { title: 'Dashboard', module: () => window.DashboardModule, icon: '🏠' },
    chat: { title: 'Komunikator', module: () => window.ChatModule, icon: '💬' },
    tasks: { title: 'Zadania', module: () => window.TasksModule, icon: '✅' },
    calendar: { title: 'Kalendarz', module: () => window.CalendarModule, icon: '📅' },
    documents: { title: 'Dokumenty', module: () => window.DocumentsModule, icon: '📁' },
    notes: { title: 'Notatki / Wiki', module: () => window.NotesModule, icon: '📝' },
    resolutions: { title: 'Uchwały', module: () => window.ResolutionsModule, icon: '📜' },
    votes: { title: 'Głosowania', module: () => window.VotesModule, icon: '🗳️' },
    commissions: { title: 'Komisje', module: () => window.CommissionsModule, icon: '🧩' },
    members: { title: 'Radni', module: () => window.MembersModule, icon: '👥' },
    analytics: { title: 'Analityka', module: () => window.AnalyticsModule, icon: '📊' },
    admin: { title: 'Panel administratora', module: () => window.AdminModule, icon: '⚙️' },
  },

  navigate(routeName, params = {}) {
    const route = this.routes[routeName];
    if (!route) return;

    if (routeName === 'admin' && !State.isAdmin()) {
      Toast.error('Brak uprawnień do panelu administratora');
      return;
    }

    State.currentRoute = routeName;

    // Update sidebar active state
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.route === routeName);
    });

    // Update title
    document.getElementById('page-title').textContent = route.title;

    // Close mobile sidebar
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-scrim').classList.remove('active');

    // Render content
    const content = document.getElementById('content');
    content.className = routeName === 'chat' || routeName === 'notes' ? 'content no-pad' : 'content';
    content.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';

    const mod = route.module();
    if (mod && mod.render) {
      mod.render(content, params).catch(err => {
        console.error(err);
        content.innerHTML = `<div class="empty-state"><div class="empty-state__icon">⚠️</div><div class="empty-state__title">Wystąpił błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
      });
    } else {
      content.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🚧</div><div class="empty-state__title">Moduł w budowie</div></div>`;
    }

    history.replaceState({ route: routeName }, '', `#${routeName}`);
  },

  init() {
    document.querySelectorAll('.nav-item[data-route]').forEach(item => {
      item.addEventListener('click', () => this.navigate(item.dataset.route));
    });

    const hash = window.location.hash.replace('#', '');
    this.navigate(this.routes[hash] ? hash : 'dashboard');
  }
};
