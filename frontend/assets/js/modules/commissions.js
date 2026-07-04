/** Commissions Module */
window.CommissionsModule = {
  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const commissions = await Api.getCommissions();
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
          <h2 style="font-family:var(--font-display);font-size:18px">Komisje Rady</h2>
          ${State.isAdmin()?`<button class="btn btn-primary" id="new-comm-btn">+ Nowa komisja</button>`:''}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:18px" id="comm-grid"></div>
      `;
      if (State.isAdmin()) container.querySelector('#new-comm-btn').onclick = () => this.openCreateModal(container);
      this.renderGrid(container.querySelector('#comm-grid'), commissions);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderGrid(grid, commissions) {
    if (!commissions.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🧩</div><div class="empty-state__text">Brak komisji</div></div>`;
      return;
    }
    grid.innerHTML = commissions.map(c => `
      <div class="card card-hover" data-comm-id="${c.id}" style="cursor:pointer;border-top:3px solid ${Utils.escapeHtml(c.color||'#3B82F6')}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px">
          <div style="display:flex;align-items:center;gap:12px">
            <div style="width:46px;height:46px;border-radius:var(--radius-md);background:${Utils.escapeHtml(c.color||'#3B82F6')}22;display:flex;align-items:center;justify-content:center;font-size:22px">${Utils.escapeHtml(c.icon||'📋')}</div>
            <div>
              <div style="font-family:var(--font-display);font-size:15px;font-weight:600">${Utils.escapeHtml(c.name)}</div>
              <div style="font-size:12.5px;color:var(--text-secondary);margin-top:2px">${Utils.escapeHtml(c.description||'')}</div>
            </div>
          </div>
          ${State.isAdmin()?`<button class="icon-btn" onclick="event.stopPropagation();CommissionsModule.openEditModal('${c.id}')" style="font-size:13px">✏️</button>`:''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div style="display:flex">
            ${(c.members||[]).slice(0,5).map(m=>Utils.avatarHtml(m,'xs')).join('')}
            ${c.members?.length>5?`<div class="avatar avatar-xs" style="background:var(--bg-surface-2);color:var(--text-secondary);font-size:9px">+${c.members.length-5}</div>`:''}
          </div>
          <div style="display:flex;gap:10px">
            <span style="font-size:12px;color:var(--text-tertiary)">👥 ${c.members?.length||0} członków</span>
            <span style="font-size:12px;color:var(--text-tertiary)">✅ ${c.task_count||0} zadań</span>
          </div>
        </div>
      </div>
    `).join('');

    grid.querySelectorAll('[data-comm-id]').forEach(card => {
      card.onclick = () => this.openDetail(card.dataset.commId);
    });
  },

  async openDetail(id) {
    try {
      const comm = await Api.getCommission(id);
      const overlay = Modal.open(`
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:12px;flex:1">
            <div style="width:40px;height:40px;border-radius:var(--radius-md);background:${Utils.escapeHtml(comm.color||'#3B82F6')}22;display:flex;align-items:center;justify-content:center;font-size:20px">${Utils.escapeHtml(comm.icon||'📋')}</div>
            <div>
              <div class="modal-title">${Utils.escapeHtml(comm.name)}</div>
              <div style="font-size:12px;color:var(--text-secondary)">${Utils.escapeHtml(comm.description||'')}</div>
            </div>
          </div>
          <button class="icon-btn modal-close-btn">✕</button>
        </div>
        <div class="modal-body">
          <div class="tabs">
            <div class="tab active" data-tab="members">Członkowie</div>
            <div class="tab" data-tab="tasks">Zadania</div>
            <div class="tab" data-tab="events">Wydarzenia</div>
          </div>
          <div id="cd-tab-members">
            <div style="display:flex;flex-direction:column;gap:10px">
              ${(comm.members||[]).map(m=>`
                <div style="display:flex;align-items:center;gap:12px;padding:10px;background:var(--bg-surface-2);border-radius:var(--radius-md)">
                  ${Utils.avatarHtml(m,'md')}
                  <div style="flex:1">
                    <div style="font-weight:600;font-size:13.5px">${Utils.escapeHtml(Utils.fullName(m))}</div>
                    <div style="font-size:12px;color:var(--text-secondary)">${Utils.escapeHtml(m.position||'')}</div>
                  </div>
                  <span class="badge ${m.role==='chair'?'badge-amber':'badge-blue'}">${m.role==='chair'?'Przewodniczący':'Członek'}</span>
                  ${State.isAdmin()?`<button class="btn btn-ghost btn-sm" onclick="CommissionsModule.removeMember('${id}','${m.id}',this)">✕</button>`:''}
                </div>`).join('')}
              ${!comm.members?.length?`<div class="empty-state" style="padding:20px"><div class="empty-state__text">Brak członków</div></div>`:''}
            </div>
            ${State.isAdmin()?`
              <div class="divider"></div>
              <div style="display:flex;gap:8px">
                <select class="field-input" id="add-member-select">
                  <option value="">Wybierz radnego...</option>
                  ${State.users.filter(u=>!comm.members?.find(m=>m.id===u.id)).map(u=>`<option value="${u.id}">${Utils.escapeHtml(Utils.fullName(u))}</option>`).join('')}
                </select>
                <select class="field-input" id="add-member-role" style="width:auto">
                  <option value="member">Członek</option>
                  <option value="chair">Przewodniczący</option>
                </select>
                <button class="btn btn-primary" id="add-member-btn">Dodaj</button>
              </div>`:''
            }
          </div>
          <div id="cd-tab-tasks" style="display:none">
            ${(comm.recent_tasks||[]).length ? comm.recent_tasks.map(t=>`
              <div class="task-mini">
                <div class="task-mini__dot" style="background:${Utils.escapeHtml(t.color||'#3B82F6')}"></div>
                <div class="task-mini__title">${Utils.escapeHtml(t.title)}</div>
                <span class="badge ${t.status==='done'?'badge-green':t.status==='in_progress'?'badge-blue':'badge-gray'}">${Utils.statusLabel(t.status)}</span>
              </div>`).join('') : `<div class="empty-state" style="padding:20px"><div class="empty-state__text">Brak zadań</div></div>`}
          </div>
          <div id="cd-tab-events" style="display:none">
            ${(comm.upcoming_events||[]).length ? comm.upcoming_events.map(e=>`
              <div class="event-mini">
                <div class="event-mini__date" style="background:${Utils.escapeHtml(e.color||'#3B82F6')}22">
                  <div class="event-mini__day" style="color:${Utils.escapeHtml(e.color||'#3B82F6')}">${new Date(e.start_date).getDate()}</div>
                  <div class="event-mini__month" style="color:${Utils.escapeHtml(e.color||'#3B82F6')}">${Utils.monthShortPl(new Date(e.start_date).getMonth())}</div>
                </div>
                <div>
                  <div class="event-mini__title">${Utils.escapeHtml(e.title)}</div>
                  <div class="event-mini__time">${Utils.formatTime(e.start_date)}</div>
                </div>
              </div>`).join('') : `<div class="empty-state" style="padding:20px"><div class="empty-state__text">Brak wydarzeń</div></div>`}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary modal-close-btn">Zamknij</button>
          <button class="btn btn-primary" onclick="Router.navigate('tasks');setTimeout(()=>window.TasksModule?.openCreateModal?.(),300)">+ Nowe zadanie</button>
        </div>
      `, { size: 'modal-lg' });

      overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
      overlay.querySelectorAll('.tab[data-tab]').forEach(tab => {
        tab.onclick = () => {
          overlay.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
          tab.classList.add('active');
          ['members','tasks','events'].forEach(t => {
            const el = overlay.querySelector(`#cd-tab-${t}`);
            if (el) el.style.display = t===tab.dataset.tab ? '' : 'none';
          });
        };
      });

      if (State.isAdmin()) {
        const addBtn = overlay.querySelector('#add-member-btn');
        if (addBtn) addBtn.onclick = async () => {
          const userId = overlay.querySelector('#add-member-select').value;
          const role = overlay.querySelector('#add-member-role').value;
          if (!userId) { Toast.error('Wybierz radnego'); return; }
          try {
            await Api.addCommissionMember(id, userId, role);
            Toast.success('Dodano członka');
            Modal.close(overlay);
            this.openDetail(id);
          } catch(err) { Toast.error(err.message); }
        };
      }
    } catch(err) { Toast.error(err.message); }
  },

  async removeMember(commId, userId, btn) {
    Modal.confirm('Usuń członka','Czy na pewno chcesz usunąć tego członka?', async () => {
      try { await Api.removeCommissionMember(commId, userId); Toast.success('Usunięto'); btn.closest('[style*="display:flex"]').remove(); } catch(err) { Toast.error(err.message); }
    });
  },

  openCreateModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowa komisja</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Nazwa *</label><input class="field-input" id="nc-name"></div>
        <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="nc-desc" style="min-height:70px"></textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Ikona (emoji)</label><input class="field-input" id="nc-icon" placeholder="📋" style="width:80px"></div>
          <div class="field"><label class="field-label">Kolor</label>
            <div class="color-swatches">
              ${['#3B82F6','#10B981','#EF4444','#F59E0B','#8B5CF6','#EC4899','#06B6D4','#64748B'].map(c=>`<div class="color-swatch" style="background:${c}" data-color="${c}"></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="nc-save-btn">Utwórz</button>
      </div>
    `);
    let color = '#3B82F6';
    overlay.querySelector('.color-swatches').querySelectorAll('.color-swatch').forEach(sw => {
      sw.onclick = () => { overlay.querySelectorAll('.color-swatch').forEach(s=>s.classList.remove('selected')); sw.classList.add('selected'); color = sw.dataset.color; };
    });
    overlay.querySelector('.color-swatch').classList.add('selected');
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#nc-save-btn').onclick = async () => {
      const name = overlay.querySelector('#nc-name').value.trim();
      if (!name) { Toast.error('Nazwa jest wymagana'); return; }
      try {
        await Api.createCommission({ name, description: overlay.querySelector('#nc-desc').value, icon: overlay.querySelector('#nc-icon').value||'📋', color });
        Toast.success('Komisja utworzona');
        State.commissions = await Api.getCommissions();
        Modal.close(overlay);
        this.render(container);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async openEditModal(id) {
    const comm = await Api.getCommission(id);
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Edytuj komisję</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Nazwa</label><input class="field-input" id="ec-name" value="${Utils.escapeHtml(comm.name)}"></div>
        <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="ec-desc">${Utils.escapeHtml(comm.description||'')}</textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Ikona</label><input class="field-input" id="ec-icon" value="${Utils.escapeHtml(comm.icon||'📋')}" style="width:80px"></div>
          <div class="field"><label class="field-label">Kolor</label>
            <div class="color-swatches">
              ${['#3B82F6','#10B981','#EF4444','#F59E0B','#8B5CF6','#EC4899','#06B6D4','#64748B'].map(c=>`<div class="color-swatch ${comm.color===c?'selected':''}" style="background:${c}" data-color="${c}"></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-danger-ghost" id="ec-delete-btn">Usuń komisję</button>
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="ec-save-btn">Zapisz</button>
      </div>
    `);
    let color = comm.color || '#3B82F6';
    overlay.querySelectorAll('.color-swatch').forEach(sw => {
      sw.onclick = () => { overlay.querySelectorAll('.color-swatch').forEach(s=>s.classList.remove('selected')); sw.classList.add('selected'); color = sw.dataset.color; };
    });
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#ec-save-btn').onclick = async () => {
      try {
        await Api.updateCommission(id, { name: overlay.querySelector('#ec-name').value, description: overlay.querySelector('#ec-desc').value, icon: overlay.querySelector('#ec-icon').value, color });
        Toast.success('Komisja zaktualizowana');
        State.commissions = await Api.getCommissions();
        Modal.close(overlay);
        this.render(document.getElementById('content'));
      } catch(err) { Toast.error(err.message); }
    };
    overlay.querySelector('#ec-delete-btn').onclick = () => {
      Modal.confirm('Usuń komisję','Tej operacji nie można cofnąć.', async () => {
        try { await Api.deleteCommission(id); Toast.success('Komisja usunięta'); State.commissions = await Api.getCommissions(); Modal.close(overlay); this.render(document.getElementById('content')); } catch(err) { Toast.error(err.message); }
      });
    };
  }
};
