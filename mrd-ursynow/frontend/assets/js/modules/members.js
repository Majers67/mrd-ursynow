/** Members / Radni Module — with RBAC role assignment */
window.MembersModule = {
  async render(container, params = {}) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const users = await Api.getUsers();
      if (params.userId) { await this.renderProfile(container, params.userId, users); return; }

      container.innerHTML = `
        <div class="filters-bar">
          <div class="search-input-wrap">
            <span class="search-input-wrap__icon">🔍</span>
            <input type="text" id="member-search" placeholder="Szukaj po imieniu, stanowisku...">
          </div>
          <select class="field-input" id="member-role-filter" style="width:auto">
            <option value="">Wszystkie role</option>
            <option value="admin">Administrator</option>
            <option value="przewodniczacy">Przewodniczący</option>
            <option value="wiceprzewodniczacy">Wiceprzewodniczący</option>
            <option value="sekretarz">Sekretarz</option>
            <option value="prezydium">Prezydium</option>
            <option value="radny">Radny</option>
            <option value="przewodniczacy_komisji">Przewod. Komisji</option>
            <option value="czlonek_komisji">Członek Komisji</option>
            <option value="gosc">Gość</option>
          </select>
          <div style="flex:1"></div>
          ${State.isAdmin()?`<button class="btn btn-primary" id="add-member-btn">+ Dodaj radnego</button>`:''}
        </div>
        <div id="members-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px"></div>
      `;

      this.renderGrid(container, users);

      const search = container.querySelector('#member-search');
      const roleFilter = container.querySelector('#member-role-filter');
      const applyFilters = () => {
        const q = search.value.toLowerCase();
        const role = roleFilter.value;
        let filtered = users;
        if (q) filtered = filtered.filter(u => Utils.fullName(u).toLowerCase().includes(q) || (u.position||'').toLowerCase().includes(q) || (u.username||'').toLowerCase().includes(q));
        if (role) filtered = filtered.filter(u => u.role === role);
        this.renderGrid(container, filtered);
      };
      search.addEventListener('input', Utils.debounce(applyFilters, 250));
      roleFilter.addEventListener('change', applyFilters);
      if (State.isAdmin()) container.querySelector('#add-member-btn').onclick = () => this.openCreateModal(container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderGrid(container, users) {
    const grid = container.querySelector('#members-grid');
    if (!users.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state__icon">👥</div><div class="empty-state__text">Brak wyników</div></div>`;
      return;
    }
    grid.innerHTML = users.map(u => {
      const isOnline = State.onlineUsers.has(u.id);
      return `
        <div class="card card-hover" data-uid="${u.id}" style="cursor:pointer">
          <div style="display:flex;gap:13px;align-items:flex-start">
            <div style="position:relative;flex-shrink:0">
              ${Utils.avatarHtml(u,'lg')}
              <div style="position:absolute;bottom:0;right:0;width:12px;height:12px;border-radius:50%;background:${isOnline?'var(--green-500)':'var(--gray-400)'};border:2px solid var(--bg-surface)" data-user-status="${u.id}"></div>
            </div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:700;font-size:14px;margin-bottom:1px">${Utils.escapeHtml(Utils.fullName(u))}</div>
              ${u.username?`<div style="font-size:11px;font-family:var(--font-mono);color:var(--text-tertiary)">@${Utils.escapeHtml(u.username)}</div>`:''}
              <div style="font-size:12px;color:var(--text-secondary);margin:3px 0">${Utils.escapeHtml(u.position||'')}</div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">
                <span class="badge ${State.roleBadgeClass(u.role)}">${State.roleLabel(u.role)}</span>
                ${(u.commissions||[]).slice(0,1).map(c=>`<span class="badge badge-gray" style="border-left:3px solid ${Utils.escapeHtml(c.color||'#3B82F6')}">${Utils.escapeHtml(c.icon||'')} ${Utils.escapeHtml(c.name)}</span>`).join('')}
                ${(u.commissions||[]).length>1?`<span class="badge badge-gray">+${u.commissions.length-1}</span>`:''}
              </div>
            </div>
          </div>
          <div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border-subtle);padding-top:10px">
            <div style="font-size:11.5px;color:var(--text-tertiary)">${isOnline?'🟢 Online':u.last_seen?`Ostatnio: ${Utils.relativeTime(u.last_seen)}`:'Nigdy'}</div>
            ${State.isAdmin()?`<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();MembersModule.openEditModal('${u.id}')">✏️ Edytuj</button>`:''}
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('[data-uid]').forEach(card => {
      card.onclick = () => this.renderProfile(document.getElementById('content'), card.dataset.uid, users);
    });
  },

  async renderProfile(container, userId, users) {
    try {
      const user = await Api.getUser(userId);
      const isMe = user.id === State.currentUser?.id;
      container.innerHTML = `
        <button class="btn btn-ghost btn-sm mb-4" onclick="MembersModule.render(document.getElementById('content'))">← Wróć do listy</button>
        <div class="profile-header">
          <div style="position:relative">
            ${Utils.avatarHtml(user,'xl')}
            <div style="position:absolute;bottom:4px;right:4px;width:14px;height:14px;border-radius:50%;background:${State.onlineUsers.has(user.id)?'var(--green-500)':'var(--gray-400)'};border:2.5px solid var(--bg-surface)"></div>
          </div>
          <div style="flex:1">
            <div class="profile-info-name">${Utils.escapeHtml(Utils.fullName(user))}</div>
            ${user.username?`<div style="font-size:12px;font-family:var(--font-mono);color:var(--text-tertiary)">@${Utils.escapeHtml(user.username)}</div>`:''}
            <div class="profile-info-position">${Utils.escapeHtml(user.position||'')}</div>
            <div class="profile-tags">
              <span class="badge ${State.roleBadgeClass(user.role)}">${State.roleLabel(user.role)}</span>
              ${user.term?`<span class="badge badge-gray">📅 Kadencja ${Utils.escapeHtml(user.term)}</span>`:''}
              ${(user.commissions||[]).map(c=>`<span class="badge badge-blue" style="border-left:3px solid ${Utils.escapeHtml(c.color||'#3B82F6')}">${Utils.escapeHtml(c.icon||'')} ${Utils.escapeHtml(c.name)}</span>`).join('')}
            </div>
            <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
              ${user.email?`<a href="mailto:${Utils.escapeHtml(user.email)}" class="btn btn-secondary btn-sm">✉️ ${Utils.escapeHtml(user.email)}</a>`:''}
              ${user.phone?`<a href="tel:${Utils.escapeHtml(user.phone)}" class="btn btn-secondary btn-sm">📞 ${Utils.escapeHtml(user.phone)}</a>`:''}
              ${isMe?`<button class="btn btn-primary btn-sm" onclick="App.openSettings()">⚙️ Edytuj profil</button>`:''}
            </div>
          </div>
          ${State.isAdmin()&&!isMe?`<button class="btn btn-secondary btn-sm" onclick="MembersModule.openEditModal('${user.id}')">✏️ Edytuj</button>`:''}
        </div>
        <div class="profile-grid">
          <div>
            ${user.bio?`<div class="card mb-4"><div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:10px">O mnie</div><p style="font-size:13.5px;line-height:1.7;color:var(--text-secondary)">${Utils.escapeHtml(user.bio)}</p></div>`:''}
            <div class="card">
              <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:12px">⚡ Ostatnia aktywność</div>
              ${(user.activity||[]).length ? user.activity.slice(0,8).map(a=>`
                <div class="activity-item">
                  <div style="width:7px;height:7px;border-radius:50%;background:var(--accent);flex-shrink:0;margin-top:6px"></div>
                  <div><div class="activity-item__text">${Utils.escapeHtml(a.details||a.action)}</div>
                  <div class="activity-item__time">${Utils.relativeTime(a.created_at)}</div></div>
                </div>`).join('') : `<div class="empty-state" style="padding:20px"><div class="empty-state__text">Brak aktywności</div></div>`}
            </div>
          </div>
          <div>
            <div class="card mb-4">
              <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:12px">🧩 Komisje</div>
              ${(user.commissions||[]).length ? user.commissions.map(c=>`
                <div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border-subtle)">
                  <div style="width:30px;height:30px;border-radius:var(--radius-sm);background:${Utils.escapeHtml(c.color||'#3B82F6')}22;display:flex;align-items:center;justify-content:center;font-size:15px">${Utils.escapeHtml(c.icon||'📋')}</div>
                  <div style="flex:1;font-size:13.5px;font-weight:500">${Utils.escapeHtml(c.name)}</div>
                  <span class="badge ${c.member_role==='chair'?'badge-amber':'badge-blue'}">${c.member_role==='chair'?'Przewodniczący':'Członek'}</span>
                </div>`).join('') : `<div class="empty-state" style="padding:20px"><div class="empty-state__text">Brak komisji</div></div>`}
            </div>
            ${State.isAdmin()?`
            <div class="card">
              <div style="font-family:var(--font-display);font-size:14px;font-weight:600;margin-bottom:12px">🔑 Przypisane role</div>
              <div id="user-roles-list">
                ${(user.roles||[]).map(r=>`<span class="badge badge-blue" style="margin:3px;background:${Utils.escapeHtml(r.color||'#3B82F6')}22;color:${Utils.escapeHtml(r.color||'#3B82F6')}">${Utils.escapeHtml(r.label)}</span>`).join('')}
              </div>
              <button class="btn btn-secondary btn-sm mt-3" onclick="MembersModule.openRoleAssignment('${user.id}')">Zarządzaj rolami</button>
            </div>`:''}
          </div>
        </div>
      `;
    } catch(err) { Toast.error(err.message); }
  },

  async openRoleAssignment(userId) {
    try {
      const [allRoles, userRoles] = await Promise.all([Api.getRoles(), Api.getUserRoles(userId)]);
      const userRoleIds = userRoles.map(r=>r.id);
      const overlay = Modal.open(`
        <div class="modal-header"><div class="modal-title">🔑 Zarządzaj rolami</div><button class="icon-btn modal-close-btn">✕</button></div>
        <div class="modal-body">
          <p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px">Zaznacz role, które ma posiadać ten użytkownik. Uprawnienia sumują się ze wszystkich przypisanych ról.</p>
          ${allRoles.map(r=>`
            <label class="checkbox-row mb-3">
              <input type="checkbox" name="role-assign" value="${r.id}" ${userRoleIds.includes(r.id)?'checked':''}>
              <div style="display:flex;align-items:center;gap:8px">
                <span style="width:12px;height:12px;border-radius:50%;background:${Utils.escapeHtml(r.color||'#64748B')}"></span>
                <div>
                  <div style="font-weight:600;font-size:13px">${Utils.escapeHtml(r.label)}</div>
                  <div style="font-size:11px;color:var(--text-tertiary)">${(r.permissions||[]).length} uprawnień ${r.is_system?'· System':''}</div>
                </div>
              </div>
            </label>`).join('')}
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary modal-close-btn">Anuluj</button>
          <button class="btn btn-primary" id="ra-save">Zapisz role</button>
        </div>
      `);
      overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
      overlay.querySelector('#ra-save').onclick = async () => {
        const selectedIds = [...overlay.querySelectorAll('input[name="role-assign"]:checked')].map(c=>c.value);
        try {
          await Api.setUserRoles(userId, selectedIds);
          Toast.success('Role zaktualizowane');
          Modal.close(overlay);
        } catch(err) { Toast.error(err.message); }
      };
    } catch(err) { Toast.error(err.message); }
  },

  openCreateModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Dodaj radnego</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label class="field-label">Imię *</label><input class="field-input" id="am-fname"></div>
          <div class="field"><label class="field-label">Nazwisko *</label><input class="field-input" id="am-lname"></div>
        </div>
        <div class="field"><label class="field-label">Email *</label><input type="email" class="field-input" id="am-email"></div>
        <div class="field"><label class="field-label">Nazwa użytkownika</label><input class="field-input" id="am-username" placeholder="np. jan.kowalski (do logowania)"></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Hasło * (min. 8 znaków)</label><input type="password" class="field-input" id="am-pass"></div>
          <div class="field"><label class="field-label">Rola</label><select class="field-input" id="am-role">
            <option value="radny">Radny</option>
            <option value="przewodniczacy_komisji">Przewod. Komisji</option>
            <option value="czlonek_komisji">Członek Komisji</option>
            <option value="prezydium">Prezydium</option>
            <option value="sekretarz">Sekretarz</option>
            <option value="wiceprzewodniczacy">Wiceprzewodniczący</option>
            <option value="przewodniczacy">Przewodniczący</option>
            <option value="gosc">Gość</option>
            <option value="admin">Administrator</option>
          </select></div>
        </div>
        <div class="field"><label class="field-label">Stanowisko</label><input class="field-input" id="am-position"></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Kadencja</label><input class="field-input" id="am-term" placeholder="2024-2026"></div>
          <div class="field"><label class="field-label">Telefon</label><input class="field-input" id="am-phone"></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="am-save">Utwórz konto</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#am-save').onclick = async () => {
      const first_name = overlay.querySelector('#am-fname').value.trim();
      const last_name = overlay.querySelector('#am-lname').value.trim();
      const email = overlay.querySelector('#am-email').value.trim();
      const password = overlay.querySelector('#am-pass').value;
      if (!first_name||!last_name||!email||!password) { Toast.error('Uzupełnij wymagane pola'); return; }
      if (password.length < 8) { Toast.error('Hasło musi mieć min. 8 znaków'); return; }
      try {
        await Api.createUser({ first_name, last_name, email, username: overlay.querySelector('#am-username').value||null, password, role: overlay.querySelector('#am-role').value, position: overlay.querySelector('#am-position').value, term: overlay.querySelector('#am-term').value, phone: overlay.querySelector('#am-phone').value });
        Toast.success('Konto utworzone');
        State.users = await Api.getUsers();
        Modal.close(overlay);
        this.render(container);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async openEditModal(userId) {
    try {
      const user = await Api.getUser(userId);
      const overlay = Modal.open(`
        <div class="modal-header"><div class="modal-title">Edytuj radnego</div><button class="icon-btn modal-close-btn">✕</button></div>
        <div class="modal-body">
          <div class="field-row">
            <div class="field"><label class="field-label">Imię</label><input class="field-input" id="eu-fname" value="${Utils.escapeHtml(user.first_name||'')}"></div>
            <div class="field"><label class="field-label">Nazwisko</label><input class="field-input" id="eu-lname" value="${Utils.escapeHtml(user.last_name||'')}"></div>
          </div>
          <div class="field"><label class="field-label">Email</label><input type="email" class="field-input" id="eu-email" value="${Utils.escapeHtml(user.email||'')}"></div>
          <div class="field"><label class="field-label">Nazwa użytkownika</label><input class="field-input" id="eu-username" value="${Utils.escapeHtml(user.username||'')}"></div>
          <div class="field-row">
            <div class="field"><label class="field-label">Rola</label><select class="field-input" id="eu-role">
              <option value="radny" ${user.role==='radny'?'selected':''}>Radny</option>
              <option value="przewodniczacy_komisji" ${user.role==='przewodniczacy_komisji'?'selected':''}>Przewod. Komisji</option>
              <option value="czlonek_komisji" ${user.role==='czlonek_komisji'?'selected':''}>Członek Komisji</option>
              <option value="prezydium" ${user.role==='prezydium'?'selected':''}>Prezydium</option>
              <option value="sekretarz" ${user.role==='sekretarz'?'selected':''}>Sekretarz</option>
              <option value="wiceprzewodniczacy" ${user.role==='wiceprzewodniczacy'?'selected':''}>Wiceprzewodniczący</option>
              <option value="przewodniczacy" ${user.role==='przewodniczacy'?'selected':''}>Przewodniczący</option>
              <option value="gosc" ${user.role==='gosc'?'selected':''}>Gość</option>
              <option value="admin" ${user.role==='admin'?'selected':''}>Administrator</option>
            </select></div>
            <div class="field"><label class="field-label">Status</label><select class="field-input" id="eu-status">
              <option value="active" ${user.status==='active'?'selected':''}>Aktywny</option>
              <option value="inactive" ${user.status==='inactive'?'selected':''}>Nieaktywny</option>
            </select></div>
          </div>
          <div class="field"><label class="field-label">Stanowisko</label><input class="field-input" id="eu-pos" value="${Utils.escapeHtml(user.position||'')}"></div>
          <div class="field-row">
            <div class="field"><label class="field-label">Kadencja</label><input class="field-input" id="eu-term" value="${Utils.escapeHtml(user.term||'')}"></div>
            <div class="field"><label class="field-label">Telefon</label><input class="field-input" id="eu-phone" value="${Utils.escapeHtml(user.phone||'')}"></div>
          </div>
          <div class="field"><label class="field-label">Bio</label><textarea class="field-textarea" id="eu-bio">${Utils.escapeHtml(user.bio||'')}</textarea></div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary btn-sm" id="eu-roles-btn">🔑 Role</button>
          <button class="btn btn-danger-ghost" id="eu-delete">Usuń konto</button>
          <button class="btn btn-secondary modal-close-btn">Anuluj</button>
          <button class="btn btn-primary" id="eu-save">Zapisz</button>
        </div>
      `);
      overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
      overlay.querySelector('#eu-roles-btn').onclick = () => { Modal.close(overlay); this.openRoleAssignment(userId); };
      overlay.querySelector('#eu-save').onclick = async () => {
        try {
          await Api.updateUser(userId, { first_name: overlay.querySelector('#eu-fname').value, last_name: overlay.querySelector('#eu-lname').value, email: overlay.querySelector('#eu-email').value, username: overlay.querySelector('#eu-username').value||null, role: overlay.querySelector('#eu-role').value, status: overlay.querySelector('#eu-status').value, position: overlay.querySelector('#eu-pos').value, term: overlay.querySelector('#eu-term').value, phone: overlay.querySelector('#eu-phone').value, bio: overlay.querySelector('#eu-bio').value });
          Toast.success('Zaktualizowano');
          State.users = await Api.getUsers();
          Modal.close(overlay);
          this.render(document.getElementById('content'));
        } catch(err) { Toast.error(err.message); }
      };
      overlay.querySelector('#eu-delete').onclick = () => {
        Modal.confirm('Usuń konto','Konto zostanie dezaktywowane. Użytkownik straci dostęp.', async () => {
          try { await Api.deleteUser(userId); Toast.success('Konto usunięte'); State.users = await Api.getUsers(); Modal.close(overlay); this.render(document.getElementById('content')); } catch(err) { Toast.error(err.message); }
        });
      };
    } catch(err) { Toast.error(err.message); }
  }
};
