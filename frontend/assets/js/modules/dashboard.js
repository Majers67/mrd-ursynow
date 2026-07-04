/** Dashboard Module */
window.DashboardModule = {
  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const data = await Api.getDashboard();
      const u = State.currentUser;
      const now = new Date();
      container.innerHTML = `
        <div class="dash-welcome fade-in">
          <div>
            <div class="dash-welcome__greeting">${Utils.greeting()}, ${Utils.escapeHtml(u.first_name)}! 👋</div>
            <div class="dash-welcome__sub">${Utils.escapeHtml(u.position || State.roleLabel(u.role))} · Kadencja ${Utils.escapeHtml(u.term || '2024-2026')}</div>
          </div>
          <div class="dash-welcome__date">
            <div style="font-size:22px;font-weight:700">${now.toLocaleDateString('pl-PL',{weekday:'long'})}</div>
            <div>${Utils.formatDate(now.toISOString())}</div>
          </div>
        </div>

        ${data.announcements && data.announcements.length ? `<div class="mb-4">${data.announcements.map(a=>`
          <div class="announcement-banner">
            <span style="font-size:18px">📢</span>
            <div><div class="announcement-banner__title">${Utils.escapeHtml(a.title)}</div>
            <div class="announcement-banner__text">${Utils.escapeHtml(a.content)}</div></div>
          </div>`).join('')}</div>` : ''}

        <div class="dash-grid fade-in">
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--accent-soft)">👥</div>
            <div><div class="stat-card__value">${data.stats.active_users}</div><div class="stat-card__label">Aktywnych radnych</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--warning-soft)">✅</div>
            <div><div class="stat-card__value">${data.stats.open_tasks}</div><div class="stat-card__label">Otwartych zadań</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--success-soft)">📁</div>
            <div><div class="stat-card__value">${data.stats.documents}</div><div class="stat-card__label">Dokumentów</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:rgba(139,92,246,0.14)">📅</div>
            <div><div class="stat-card__value">${data.stats.upcoming_events}</div><div class="stat-card__label">Nadch. wydarzeń</div></div>
          </div>
        </div>

        <div class="dash-columns fade-in">
          <div>
            <div class="card mb-4">
              <div class="dash-panel-header mb-3">
                <div class="dash-panel-title">📋 Dzisiejsze zadania</div>
                <button class="btn btn-ghost btn-sm" onclick="Router.navigate('tasks')">Wszystkie →</button>
              </div>
              ${data.today_tasks.length ? data.today_tasks.map(t=>`
                <div class="task-mini">
                  <div class="task-mini__dot" style="background:${Utils.escapeHtml(t.color||'#3B82F6')}"></div>
                  <div class="task-mini__title">${Utils.escapeHtml(t.title)}</div>
                  <span class="badge ${t.priority==='urgent'?'badge-red':t.priority==='high'?'badge-amber':'badge-blue'}">${Utils.priorityLabel(t.priority)}</span>
                  ${t.due_date?`<div class="task-mini__meta ${Utils.isOverdue(t.due_date)?'overdue':''}">${Utils.formatDate(t.due_date)}</div>`:''}
                </div>`).join('') : `<div class="empty-state" style="padding:24px"><div class="empty-state__icon">🎉</div><div class="empty-state__text">Brak zadań na dziś</div></div>`}
            </div>

            <div class="card mb-4">
              <div class="dash-panel-header mb-3">
                <div class="dash-panel-title">📅 Nadchodzące wydarzenia</div>
                <button class="btn btn-ghost btn-sm" onclick="Router.navigate('calendar')">Kalendarz →</button>
              </div>
              ${data.upcoming_events.length ? data.upcoming_events.map(e=>{const d=new Date(e.start_date);return`
                <div class="event-mini">
                  <div class="event-mini__date" style="background:${Utils.escapeHtml(e.color||'#3B82F6')}22">
                    <div class="event-mini__day" style="color:${Utils.escapeHtml(e.color||'#3B82F6')}">${d.getDate()}</div>
                    <div class="event-mini__month" style="color:${Utils.escapeHtml(e.color||'#3B82F6')}">${Utils.monthShortPl(d.getMonth())}</div>
                  </div>
                  <div>
                    <div class="event-mini__title">${Utils.escapeHtml(e.title)}</div>
                    <div class="event-mini__time">🕐 ${Utils.formatTime(e.start_date)}${e.location?` · 📍 ${Utils.escapeHtml(e.location)}`:''}</div>
                  </div>
                </div>`}).join('') : `<div class="empty-state" style="padding:24px"><div class="empty-state__text">Brak nadchodzących wydarzeń</div></div>`}
            </div>

            <div class="card">
              <div class="dash-panel-header mb-3">
                <div class="dash-panel-title">🚀 Szybkie akcje</div>
              </div>
              <div class="quick-actions">
                <div class="quick-action" onclick="Router.navigate('tasks');setTimeout(()=>window.TasksModule?.openCreateModal?.(),300)"><div class="quick-action__icon">✅</div><div class="quick-action__label">Nowe zadanie</div></div>
                <div class="quick-action" onclick="Router.navigate('calendar');setTimeout(()=>window.CalendarModule?.openCreateModal?.(),300)"><div class="quick-action__icon">📅</div><div class="quick-action__label">Wydarzenie</div></div>
                <div class="quick-action" onclick="Router.navigate('documents');setTimeout(()=>window.DocumentsModule?.openUploadModal?.(),300)"><div class="quick-action__icon">📁</div><div class="quick-action__label">Dokument</div></div>
                <div class="quick-action" onclick="Router.navigate('chat')"><div class="quick-action__icon">💬</div><div class="quick-action__label">Chat</div></div>
              </div>
            </div>
          </div>

          <div>
            <div class="card mb-4">
              <div class="dash-panel-header mb-3">
                <div class="dash-panel-title">📁 Ostatnie dokumenty</div>
                <button class="btn btn-ghost btn-sm" onclick="Router.navigate('documents')">Wszystkie →</button>
              </div>
              ${data.recent_documents.length ? data.recent_documents.map(d=>`
                <div class="task-mini" onclick="Router.navigate('documents')" style="cursor:pointer">
                  <span style="font-size:18px">${Utils.fileIcon(d.mime_type)}</span>
                  <div class="task-mini__title">${Utils.escapeHtml(d.title)}</div>
                  <div class="task-mini__meta">${Utils.fileSize(d.file_size)}</div>
                </div>`).join('') : `<div class="empty-state" style="padding:24px"><div class="empty-state__text">Brak dokumentów</div></div>`}
            </div>

            <div class="card">
              <div class="dash-panel-header mb-3">
                <div class="dash-panel-title">⚡ Ostatnia aktywność</div>
              </div>
              ${data.recent_activity.length ? data.recent_activity.slice(0,8).map(a=>`
                <div class="activity-item">
                  ${Utils.avatarHtml({first_name:a.first_name,last_name:a.last_name,avatar:a.avatar},'xs')}
                  <div>
                    <div class="activity-item__text"><strong>${Utils.escapeHtml(a.first_name)}</strong> ${Utils.escapeHtml(a.details||a.action)}</div>
                    <div class="activity-item__time">${Utils.relativeTime(a.created_at)}</div>
                  </div>
                </div>`).join('') : `<div class="empty-state" style="padding:24px"><div class="empty-state__text">Brak aktywności</div></div>`}
            </div>
          </div>
        </div>
      `;
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__icon">❌</div><div class="empty-state__title">Błąd ładowania</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  }
};
