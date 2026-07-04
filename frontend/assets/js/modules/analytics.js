/** Analytics Module */
window.AnalyticsModule = {
  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const [users, tasks, events, docs] = await Promise.all([
        Api.getUsers(), Api.getTasks(), Api.getEvents(), Api.getDocuments()
      ]);

      const tasksByStatus = {};
      const tasksByPriority = {};
      tasks.forEach(t => {
        tasksByStatus[t.status] = (tasksByStatus[t.status]||0)+1;
        tasksByPriority[t.priority] = (tasksByPriority[t.priority]||0)+1;
      });

      const commissionActivity = {};
      State.commissions.forEach(c => { commissionActivity[c.name] = { tasks: 0, color: c.color }; });
      tasks.forEach(t => {
        const comm = State.commissions.find(c=>c.id===t.commission_id);
        if (comm) commissionActivity[comm.name].tasks++;
      });

      const sortedComms = Object.entries(commissionActivity).sort((a,b)=>b[1].tasks-a[1].tasks);
      const maxTasks = Math.max(...sortedComms.map(([,v])=>v.tasks), 1);

      container.innerHTML = `
        <div class="dash-grid">
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--accent-soft)">👥</div>
            <div><div class="stat-card__value">${users.length}</div><div class="stat-card__label">Łącznie radnych</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--warning-soft)">✅</div>
            <div><div class="stat-card__value">${tasks.length}</div><div class="stat-card__label">Łącznie zadań</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:var(--success-soft)">📅</div>
            <div><div class="stat-card__value">${events.length}</div><div class="stat-card__label">Wydarzeń</div></div>
          </div>
          <div class="stat-card">
            <div class="stat-card__icon" style="background:rgba(139,92,246,.14)">📁</div>
            <div><div class="stat-card__value">${docs.length}</div><div class="stat-card__label">Dokumentów</div></div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:16px">✅ Zadania wg statusu</div>
            ${[['todo','Do zrobienia','#94A3B8'],['in_progress','W trakcie','#3B82F6'],['review','Weryfikacja','#F59E0B'],['done','Zrobione','#10B981']].map(([status,label,color])=>{
              const count = tasksByStatus[status]||0;
              const pct = tasks.length ? Math.round(count/tasks.length*100) : 0;
              return `
                <div style="margin-bottom:12px">
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">
                    <span>${label}</span><span style="font-weight:600">${count} (${pct}%)</span>
                  </div>
                  <div class="progress-bar"><div class="progress-bar__fill" style="width:${pct}%;background:${color}"></div></div>
                </div>`;
            }).join('')}
          </div>

          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:16px">🧩 Aktywność komisji</div>
            ${sortedComms.map(([name, data]) => {
              const pct = maxTasks > 0 ? Math.round(data.tasks/maxTasks*100) : 0;
              return `
                <div style="margin-bottom:12px">
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px">
                    <span>${Utils.escapeHtml(name)}</span><span style="font-weight:600">${data.tasks} zadań</span>
                  </div>
                  <div class="progress-bar"><div class="progress-bar__fill" style="width:${pct}%;background:${Utils.escapeHtml(data.color||'#3B82F6')}"></div></div>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px">
          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:14px">⚡ Priorytety zadań</div>
            ${[['urgent','Pilne','#EF4444'],['high','Wysoki','#F59E0B'],['medium','Średni','#3B82F6'],['low','Niski','#94A3B8']].map(([p,label,color])=>{
              const count = tasksByPriority[p]||0;
              const pct = tasks.length ? Math.round(count/tasks.length*100) : 0;
              return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
                <div style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0"></div>
                <div style="flex:1;font-size:13px">${label}</div>
                <div style="font-weight:700;font-size:13px">${count}</div>
                <div style="font-size:11.5px;color:var(--text-tertiary);width:36px;text-align:right">${pct}%</div>
              </div>`;
            }).join('')}
          </div>

          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:14px">👥 Role radnych</div>
            ${[['admin','Administrator','badge-red'],['przewodniczacy','Przewodniczący','badge-purple'],['prezydium','Prezydium','badge-blue'],['radny','Radny','badge-green'],['gosc','Gość','badge-gray']].map(([role,label,cls])=>{
              const count = users.filter(u=>u.role===role).length;
              return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
                <span class="badge ${cls}">${label}</span>
                <div style="flex:1"></div>
                <div style="font-weight:700;font-size:15px">${count}</div>
              </div>`;
            }).join('')}
          </div>

          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:14px">📅 Nadchodzące (7 dni)</div>
            ${(() => {
              const now = new Date();
              const week = new Date(now.getTime()+7*24*60*60*1000);
              const upcoming = events.filter(e=>new Date(e.start_date)>=now&&new Date(e.start_date)<=week);
              if (!upcoming.length) return `<div class="empty-state" style="padding:14px"><div class="empty-state__text">Brak wydarzeń</div></div>`;
              return upcoming.slice(0,5).map(e=>`
                <div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
                  <div style="width:8px;height:8px;border-radius:50%;background:${Utils.escapeHtml(e.color||'#3B82F6')};flex-shrink:0"></div>
                  <div style="flex:1;min-width:0">
                    <div style="font-size:13px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${Utils.escapeHtml(e.title)}</div>
                    <div style="font-size:11px;color:var(--text-tertiary)">${Utils.formatDate(e.start_date)}</div>
                  </div>
                </div>`).join('');
            })()}
          </div>
        </div>
      `;
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  }
};
