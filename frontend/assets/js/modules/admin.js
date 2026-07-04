/** Admin Panel Module — Full RBAC + User Management */
window.AdminModule = {
  async render(container) {
    if (!State.isAdmin()) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🔒</div><div class="empty-state__title">Brak dostępu</div><div class="empty-state__text">Panel administracyjny dostępny tylko dla Administratorów</div></div>`;
      return;
    }
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const stats = await Api.getAdminStats();
      container.innerHTML = `
        <div class="tabs">
          <div class="tab active" data-tab="overview">📊 Przegląd</div>
          <div class="tab" data-tab="users">👥 Użytkownicy</div>
          <div class="tab" data-tab="roles">🔑 Role i uprawnienia</div>
          <div class="tab" data-tab="channels">💬 Kanały</div>
          <div class="tab" data-tab="announcements">📢 Ogłoszenia</div>
          <div class="tab" data-tab="logs">📋 Logi</div>
          <div class="tab" data-tab="export">⬇️ Eksport</div>
        </div>
        <div id="admin-tab-content"></div>
      `;
      const tc = container.querySelector('#admin-tab-content');
      container.querySelectorAll('.tab[data-tab]').forEach(tab => {
        tab.onclick = () => {
          container.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
          tab.classList.add('active');
          this.renderTab(tc, tab.dataset.tab, stats);
        };
      });
      this.renderTab(tc, 'overview', stats);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  async renderTab(container, tab, stats) {
    if (tab === 'overview') {
      container.innerHTML = `
        <div class="dash-grid" style="margin-bottom:20px">
          ${[['👥',stats.stats.total_users,'Użytkowników','var(--accent-soft)'],['✅',stats.stats.total_tasks,'Zadań','var(--warning-soft)'],['💬',stats.stats.total_messages,'Wiadomości','var(--success-soft)'],['📁',stats.stats.total_documents,'Dokumentów','rgba(139,92,246,.14)'],['📅',stats.stats.total_events,'Wydarzeń','rgba(236,72,153,.14)'],['🗳️',stats.stats.total_votes,'Głosowań','rgba(6,182,212,.14)'],['📜',stats.stats.total_resolutions,'Uchwał','rgba(245,158,11,.14)'],['📝',stats.stats.total_notes,'Notatek','rgba(99,102,241,.14)']].map(([icon,val,label,bg])=>`
            <div class="stat-card"><div class="stat-card__icon" style="background:${bg}">${icon}</div><div><div class="stat-card__value">${val}</div><div class="stat-card__label">${label}</div></div></div>`).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:14px">Podział ról</div>
            ${(stats.roleDistribution||[]).map(r=>`
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
                <span class="badge ${State.roleBadgeClass(r.role)}">${State.roleLabel(r.role)}</span>
                <strong>${r.count}</strong>
              </div>`).join('')}
          </div>
          <div class="card">
            <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:14px">Ostatnie logowania</div>
            ${(stats.recentLogins||[]).slice(0,8).map(u=>`
              <div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--border-subtle)">
                ${Utils.avatarHtml(u,'xs')}
                <span style="flex:1;font-size:13px">${Utils.escapeHtml(u.first_name)} ${Utils.escapeHtml(u.last_name)}</span>
                <span style="font-size:11px;color:var(--text-tertiary)">${Utils.relativeTime(u.last_seen)}</span>
              </div>`).join('')}
          </div>
        </div>
      `;
    }

    else if (tab === 'users') {
      const users = await Api.getUsers();
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:600">Użytkownicy (${users.length})</div>
          <button class="btn btn-primary" id="add-user-btn">+ Dodaj użytkownika</button>
        </div>
        <div class="card" style="padding:0;overflow:hidden">
          <table class="data-table">
            <thead><tr><th>Użytkownik</th><th>Login</th><th>Email</th><th>Rola</th><th>Status</th><th>Ostatnio</th><th>Akcje</th></tr></thead>
            <tbody>
              ${users.map(u=>`<tr>
                <td><div style="display:flex;align-items:center;gap:8px">${Utils.avatarHtml(u,'sm')}<strong>${Utils.escapeHtml(Utils.fullName(u))}</strong></div></td>
                <td style="font-size:12px;font-family:var(--font-mono);color:var(--text-secondary)">@${Utils.escapeHtml(u.username||'')}</td>
                <td style="font-size:12.5px;color:var(--text-secondary)">${Utils.escapeHtml(u.email)}</td>
                <td><span class="badge ${State.roleBadgeClass(u.role)}">${State.roleLabel(u.role)}</span></td>
                <td><span class="badge ${u.status==='active'?'badge-green':'badge-red'}">${u.status==='active'?'Aktywny':'Nieaktywny'}</span></td>
                <td style="font-size:11px;color:var(--text-tertiary)">${u.last_seen?Utils.relativeTime(u.last_seen):'Nigdy'}</td>
                <td style="display:flex;gap:4px">
                  <button class="btn btn-ghost btn-sm" onclick="AdminModule.openUserEdit('${u.id}')" title="Edytuj">✏️</button>
                  <button class="btn btn-ghost btn-sm" onclick="AdminModule.resetUserPassword('${u.id}')" title="Reset hasła">🔑</button>
                  ${u.status==='active'
                    ? `<button class="btn btn-ghost btn-sm" onclick="AdminModule.blockUser('${u.id}',false)" title="Zablokuj" style="color:var(--danger)">🚫</button>`
                    : `<button class="btn btn-ghost btn-sm" onclick="AdminModule.blockUser('${u.id}',true)" title="Odblokuj" style="color:var(--success)">✅</button>`}
                </td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
      container.querySelector('#add-user-btn').onclick = () => Router.navigate('members');
    }

    else if (tab === 'roles') {
      let roles = [];
      let permissions = {};
      try { [roles, permissions] = await Promise.all([Api.getRoles(), Api.getPermissions()]); } catch {}

      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:600">Role i uprawnienia</div>
          <button class="btn btn-primary" id="create-role-btn">+ Nowa rola</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px" id="roles-grid">
          ${roles.map(r=>`
            <div class="card" style="border-top:3px solid ${Utils.escapeHtml(r.color||'#64748B')}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
                <div>
                  <div style="font-weight:700;font-size:14px">${Utils.escapeHtml(r.label)}</div>
                  <div style="font-size:11px;font-family:var(--font-mono);color:var(--text-tertiary)">@${Utils.escapeHtml(r.name)}</div>
                </div>
                <div style="display:flex;gap:6px">
                  ${r.is_system?`<span class="badge badge-gray">System</span>`:''}
                  ${!r.is_system||r.name!=='admin'?`<button class="btn btn-ghost btn-sm" onclick="AdminModule.editRole('${r.id}')">✏️</button>`:''}
                </div>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px">${(r.permissions||[]).length} uprawnień</div>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                ${(r.permissions||[]).slice(0,6).map(p=>`<span class="badge badge-blue" style="font-size:10px">${Utils.escapeHtml(p.split('.')[1]||p)}</span>`).join('')}
                ${(r.permissions||[]).length>6?`<span class="badge badge-gray" style="font-size:10px">+${(r.permissions||[]).length-6}</span>`:''}
              </div>
            </div>`).join('')}
        </div>
      `;
      container.querySelector('#create-role-btn').onclick = () => this.openCreateRoleModal(permissions, container, tab, stats);
    }

    else if (tab === 'channels') {
      const channels = await Api.getChannels();
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:600">Kanały (${channels.length})</div>
          <button class="btn btn-primary" id="create-channel-btn">+ Nowy kanał</button>
        </div>
        <div class="card" style="padding:0;overflow:hidden">
          <table class="data-table">
            <thead><tr><th>Kanał</th><th>Typ</th><th>Opis</th><th>Widoczność</th></tr></thead>
            <tbody>
              ${channels.map(ch=>`<tr>
                <td><div style="display:flex;align-items:center;gap:8px"><span style="font-size:17px">${Utils.escapeHtml(ch.icon||'#')}</span><strong>#${Utils.escapeHtml(ch.name)}</strong></div></td>
                <td><span class="badge ${ch.type==='public'?'badge-green':ch.type==='private'?'badge-red':ch.type==='commission'?'badge-blue':'badge-amber'}">${ch.type}</span></td>
                <td style="font-size:12.5px;color:var(--text-secondary)">${Utils.escapeHtml(ch.description||'')}</td>
                <td style="font-size:12px">${ch.type==='public'?'Wszyscy':ch.type==='private'?'Wybrane role':ch.type==='commission'?'Komisja':'Ogłoszenia'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
      container.querySelector('#create-channel-btn').onclick = () => Router.navigate('chat');
    }

    else if (tab === 'announcements') {
      const anns = await Api.getAnnouncements();
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:600">Ogłoszenia systemowe</div>
          <button class="btn btn-primary" id="new-ann-btn">+ Nowe ogłoszenie</button>
        </div>
        <div id="ann-list">
          ${anns.length ? anns.map(a=>`
            <div class="card mb-3" style="border-left:4px solid ${a.priority==='urgent'?'var(--danger)':a.priority==='high'?'var(--warning)':'var(--accent)'}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start">
                <div style="flex:1">
                  <div style="font-weight:700;font-size:14px;margin-bottom:4px">${Utils.escapeHtml(a.title)}</div>
                  <div style="font-size:13px;color:var(--text-secondary);margin-bottom:8px">${Utils.escapeHtml(a.content)}</div>
                  <div style="font-size:11.5px;color:var(--text-tertiary)">
                    ${Utils.escapeHtml(a.first_name||'')} ${Utils.escapeHtml(a.last_name||'')} · ${Utils.formatDate(a.created_at)}
                    ${a.expires_at?` · Wygasa: ${Utils.formatDate(a.expires_at)}`:''}
                  </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center">
                  <span class="badge ${a.is_active?'badge-green':'badge-gray'}">${a.is_active?'Aktywne':'Nieaktywne'}</span>
                  <button class="btn btn-ghost btn-sm" onclick="AdminModule.toggleAnnouncement('${a.id}',${a.is_active?0:1},this)">${a.is_active?'Wyłącz':'Włącz'}</button>
                  <button class="btn btn-ghost btn-sm" onclick="AdminModule.deleteAnnouncement('${a.id}',this)" style="color:var(--danger)">🗑️</button>
                </div>
              </div>
            </div>`).join('') : `<div class="empty-state"><div class="empty-state__icon">📢</div><div class="empty-state__text">Brak ogłoszeń</div></div>`}
        </div>
      `;
      container.querySelector('#new-ann-btn').onclick = () => this.openAnnouncementModal(container, tab, stats);
    }

    else if (tab === 'logs') {
      const logs = await Api.getAdminLogs();
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:600">Logi aktywności (${logs.length})</div>
        </div>
        <div class="card" style="padding:0;overflow:hidden;max-height:600px;overflow-y:auto">
          <table class="data-table">
            <thead><tr><th>Użytkownik</th><th>Akcja</th><th>Szczegóły</th><th>Czas</th></tr></thead>
            <tbody>
              ${logs.map(l=>`<tr>
                <td style="font-size:12.5px;white-space:nowrap">${Utils.escapeHtml(l.first_name||'')} ${Utils.escapeHtml(l.last_name||'')}
                  <span class="badge ${State.roleBadgeClass(l.role)}" style="margin-left:4px;font-size:9px">${State.roleLabel(l.role)}</span>
                </td>
                <td><span class="badge badge-blue" style="font-size:10px">${Utils.escapeHtml(l.action)}</span></td>
                <td style="font-size:12px;color:var(--text-secondary);max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${Utils.escapeHtml(l.details||'-')}</td>
                <td style="font-size:11px;color:var(--text-tertiary);white-space:nowrap">${Utils.formatDateTime(l.created_at)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    else if (tab === 'export') {
      container.innerHTML = `
        <div style="font-family:var(--font-display);font-size:15px;font-weight:600;margin-bottom:8px">Eksport danych</div>
        <p style="color:var(--text-secondary);font-size:13.5px;margin-bottom:20px">Pobierz dane w formacie JSON do analizy lub kopii zapasowej.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px">
          ${[['users','Radni','👥'],['tasks','Zadania','✅'],['documents','Dokumenty','📁'],['events','Wydarzenia','📅'],['resolutions','Uchwały','📜'],['votes','Głosowania','🗳️']].map(([type,label,icon])=>`
            <div class="card card-hover" style="cursor:pointer;text-align:center;padding:24px 16px" onclick="AdminModule.exportData('${type}','${label}')">
              <div style="font-size:36px;margin-bottom:10px">${icon}</div>
              <div style="font-weight:600;margin-bottom:4px">${label}</div>
              <div style="font-size:12px;color:var(--text-secondary)">⬇️ Eksportuj JSON</div>
            </div>`).join('')}
        </div>
      `;
    }
  },

  async openUserEdit(userId) {
    // Delegate to MembersModule
    window.MembersModule?.openEditModal?.(userId);
  },

  resetUserPassword(userId) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">🔑 Reset hasła</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <p style="font-size:13.5px;color:var(--text-secondary);margin-bottom:16px">Ustaw nowe tymczasowe hasło dla tego użytkownika.</p>
        <div class="field"><label class="field-label">Nowe hasło (min. 8 znaków)</label>
          <input type="password" class="field-input" id="rp-pass" placeholder="Nowe hasło">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="rp-save">Ustaw hasło</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#rp-save').onclick = async () => {
      const pass = overlay.querySelector('#rp-pass').value;
      if (pass.length < 8) { Toast.error('Hasło musi mieć min. 8 znaków'); return; }
      try {
        await Api.resetPassword(userId, pass);
        Toast.success('Hasło zostało zresetowane');
        Modal.close(overlay);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async blockUser(userId, unblock) {
    Modal.confirm(
      unblock ? 'Odblokuj użytkownika' : 'Zablokuj użytkownika',
      unblock ? 'Użytkownik odzyska dostęp do platformy.' : 'Użytkownik straci dostęp do platformy.',
      async () => {
        try {
          if (unblock) await Api.unblockUser(userId);
          else await Api.blockUser(userId);
          Toast.success(unblock ? 'Użytkownik odblokowany' : 'Użytkownik zablokowany');
          this.render(document.getElementById('content'));
        } catch(err) { Toast.error(err.message); }
      }, { danger: !unblock, confirmText: unblock ? 'Odblokuj' : 'Zablokuj' }
    );
  },

  async editRole(roleId) {
    let roles = [], permissions = {};
    try { [roles, permissions] = await Promise.all([Api.getRoles(), Api.getPermissions()]); } catch {}
    const role = roles.find(r=>r.id===roleId);
    if (!role) return;

    const permKeys = Object.keys(permissions);
    const groups = {};
    permKeys.forEach(k => {
      const [module] = k.split('.');
      if (!groups[module]) groups[module] = [];
      groups[module].push(k);
    });

    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Edytuj rolę: ${Utils.escapeHtml(role.label)}</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label class="field-label">Etykieta</label><input class="field-input" id="er-label" value="${Utils.escapeHtml(role.label)}"></div>
          <div class="field"><label class="field-label">Kolor</label><input type="color" class="field-input" id="er-color" value="${role.color||'#64748B'}" style="height:42px;padding:4px"></div>
        </div>
        <div class="field-label mb-2">Uprawnienia</div>
        <div style="max-height:320px;overflow-y:auto;border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px">
          ${Object.entries(groups).map(([module,perms])=>`
            <div style="margin-bottom:12px">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-tertiary);margin-bottom:6px">${module}</div>
              ${perms.map(p=>`
                <label class="checkbox-row mb-1" style="font-size:12.5px">
                  <input type="checkbox" name="perm" value="${p}" ${(role.permissions||[]).includes(p)?'checked':''}> ${Utils.escapeHtml(permissions[p]||p)}
                </label>`).join('')}
            </div>`).join('')}
        </div>
      </div>
      <div class="modal-footer">
        ${!role.is_system?`<button class="btn btn-danger-ghost" id="er-delete">Usuń rolę</button>`:''}
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="er-save">Zapisz</button>
      </div>
    `, { size: 'modal-lg' });

    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#er-save').onclick = async () => {
      const selectedPerms = [...overlay.querySelectorAll('input[name="perm"]:checked')].map(c=>c.value);
      try {
        await Api.updateRole(roleId, { label: overlay.querySelector('#er-label').value, color: overlay.querySelector('#er-color').value, permissions: selectedPerms });
        Toast.success('Rola zaktualizowana');
        Modal.close(overlay);
        this.render(document.getElementById('content'));
      } catch(err) { Toast.error(err.message); }
    };
    if (!role.is_system) {
      overlay.querySelector('#er-delete').onclick = () => {
        Modal.confirm('Usuń rolę','Czy na pewno chcesz usunąć tę rolę?', async () => {
          try { await Api.deleteRole(roleId); Toast.success('Rola usunięta'); Modal.close(overlay); this.render(document.getElementById('content')); } catch(err) { Toast.error(err.message); }
        });
      };
    }
  },

  openCreateRoleModal(permissions, container, tab, stats) {
    const permKeys = Object.keys(permissions);
    const groups = {};
    permKeys.forEach(k => { const [m]=k.split('.'); if(!groups[m]) groups[m]=[]; groups[m].push(k); });
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowa rola</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label class="field-label">Nazwa systemowa (bez spacji)</label><input class="field-input" id="cr-name" placeholder="np. moderator"></div>
          <div class="field"><label class="field-label">Etykieta</label><input class="field-input" id="cr-label" placeholder="np. Moderator"></div>
        </div>
        <div class="field"><label class="field-label">Kolor</label><input type="color" class="field-input" id="cr-color" value="#3B82F6" style="height:42px;padding:4px"></div>
        <div class="field-label mb-2">Uprawnienia</div>
        <div style="max-height:280px;overflow-y:auto;border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px">
          ${Object.entries(groups).map(([module,perms])=>`
            <div style="margin-bottom:12px">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-tertiary);margin-bottom:6px">${module}</div>
              ${perms.map(p=>`<label class="checkbox-row mb-1" style="font-size:12.5px"><input type="checkbox" name="perm" value="${p}"> ${Utils.escapeHtml(permissions[p]||p)}</label>`).join('')}
            </div>`).join('')}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="cr-save">Utwórz rolę</button>
      </div>
    `, { size: 'modal-lg' });
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#cr-save').onclick = async () => {
      const name = overlay.querySelector('#cr-name').value.trim().replace(/\s+/g,'_');
      const label = overlay.querySelector('#cr-label').value.trim();
      if (!name||!label) { Toast.error('Nazwa i etykieta są wymagane'); return; }
      const selectedPerms = [...overlay.querySelectorAll('input[name="perm"]:checked')].map(c=>c.value);
      try {
        await Api.createRole({ name, label, color: overlay.querySelector('#cr-color').value, permissions: selectedPerms });
        Toast.success('Rola utworzona');
        Modal.close(overlay);
        this.renderTab(container, tab, stats);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async toggleAnnouncement(id, active, btn) {
    try {
      await Api.updateAnnouncement(id, { is_active: active });
      btn.previousElementSibling.className = `badge ${active?'badge-green':'badge-gray'}`;
      btn.previousElementSibling.textContent = active?'Aktywne':'Nieaktywne';
      btn.textContent = active?'Wyłącz':'Włącz';
      btn.setAttribute('onclick',`AdminModule.toggleAnnouncement('${id}',${active?0:1},this)`);
      Toast.success('Zaktualizowano');
    } catch(err) { Toast.error(err.message); }
  },

  async deleteAnnouncement(id, btn) {
    Modal.confirm('Usuń ogłoszenie','Czy na pewno?', async () => {
      try { await Api.deleteAnnouncement(id); btn.closest('.card').remove(); Toast.success('Usunięto'); } catch(err) { Toast.error(err.message); }
    });
  },

  openAnnouncementModal(container, tab, stats) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">📢 Nowe ogłoszenie</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Tytuł *</label><input class="field-input" id="an-title"></div>
        <div class="field"><label class="field-label">Treść *</label><textarea class="field-textarea" id="an-content"></textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Priorytet</label><select class="field-input" id="an-priority">
            <option value="normal">Normalny</option><option value="high">Wysoki</option><option value="urgent">Pilny</option>
          </select></div>
          <div class="field"><label class="field-label">Wygasa</label><input type="datetime-local" class="field-input" id="an-expires"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="an-save">Opublikuj</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#an-save').onclick = async () => {
      const title = overlay.querySelector('#an-title').value.trim();
      const content = overlay.querySelector('#an-content').value.trim();
      if (!title||!content) { Toast.error('Uzupełnij tytuł i treść'); return; }
      try {
        await Api.createAnnouncement({ title, content, priority: overlay.querySelector('#an-priority').value, expires_at: overlay.querySelector('#an-expires').value||null });
        Toast.success('Ogłoszenie opublikowane');
        Modal.close(overlay);
        this.renderTab(container, tab, stats);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async exportData(type, label) {
    try {
      const data = await Api.exportData(type);
      const blob = new Blob([JSON.stringify(data,null,2)], { type:'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mrd-ursynow-${type}-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      Toast.success(`Eksportowano: ${label}`);
    } catch(err) { Toast.error(err.message); }
  }
};
