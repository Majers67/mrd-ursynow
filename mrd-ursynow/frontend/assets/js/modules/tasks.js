/** Tasks / Kanban Module */
window.TasksModule = {
  tasks: [],
  view: 'kanban',
  draggedTask: null,
  columns: [
    { id: 'todo', label: 'Do zrobienia', color: '#94A3B8' },
    { id: 'in_progress', label: 'W trakcie', color: '#3B82F6' },
    { id: 'review', label: 'Weryfikacja', color: '#F59E0B' },
    { id: 'done', label: 'Zrobione', color: '#10B981' },
  ],

  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      this.tasks = await Api.getTasks();
      this.renderBoard(container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderBoard(container) {
    container.innerHTML = `
      <div class="kanban-toolbar">
        <div class="view-switch">
          <button class="view-switch__btn ${this.view==='kanban'?'active':''}" data-view="kanban">⊞ Kanban</button>
          <button class="view-switch__btn ${this.view==='list'?'active':''}" data-view="list">☰ Lista</button>
        </div>
        <div class="search-input-wrap">
          <span class="search-input-wrap__icon">🔍</span>
          <input type="text" id="task-search" placeholder="Szukaj zadań...">
        </div>
        <select class="field-input" id="task-filter-priority" style="width:auto">
          <option value="">Wszystkie priorytety</option>
          <option value="urgent">Pilne</option>
          <option value="high">Wysoki</option>
          <option value="medium">Średni</option>
          <option value="low">Niski</option>
        </select>
        <select class="field-input" id="task-filter-commission" style="width:auto">
          <option value="">Wszystkie komisje</option>
          ${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
        </select>
        <button class="btn btn-primary" id="create-task-btn">+ Nowe zadanie</button>
      </div>
      <div id="task-board-area"></div>
    `;

    container.querySelectorAll('.view-switch__btn').forEach(btn => {
      btn.onclick = () => { this.view = btn.dataset.view; this.renderBoard(container); };
    });
    container.querySelector('#create-task-btn').onclick = () => this.openCreateModal();
    container.querySelector('#task-search').addEventListener('input', Utils.debounce(() => this.applyFilters(container), 300));
    container.querySelector('#task-filter-priority').addEventListener('change', () => this.applyFilters(container));
    container.querySelector('#task-filter-commission').addEventListener('change', () => this.applyFilters(container));

    this.renderView(container.querySelector('#task-board-area'), this.tasks);
  },

  applyFilters(container) {
    const q = container.querySelector('#task-search').value.toLowerCase();
    const priority = container.querySelector('#task-filter-priority').value;
    const commission = container.querySelector('#task-filter-commission').value;
    let filtered = this.tasks;
    if (q) filtered = filtered.filter(t => t.title.toLowerCase().includes(q) || (t.description||'').toLowerCase().includes(q));
    if (priority) filtered = filtered.filter(t => t.priority === priority);
    if (commission) filtered = filtered.filter(t => t.commission_id === commission);
    this.renderView(container.querySelector('#task-board-area'), filtered);
  },

  renderView(area, tasks) {
    if (this.view === 'kanban') this.renderKanban(area, tasks);
    else this.renderList(area, tasks);
  },

  renderKanban(area, tasks) {
    area.innerHTML = `
      <div class="kanban-board">
        ${this.columns.map(col => {
          const colTasks = tasks.filter(t => t.status === col.id).sort((a,b)=>(a.order_index||0)-(b.order_index||0));
          return `
            <div class="kanban-column" data-col-status="${col.id}">
              <div class="kanban-column-header">
                <span style="width:10px;height:10px;border-radius:50%;background:${col.color};flex-shrink:0;display:inline-block"></span>
                <span class="kanban-column-title">${col.label}</span>
                <span class="kanban-column-count">${colTasks.length}</span>
              </div>
              <div class="kanban-cards" data-drop-zone="${col.id}">
                ${colTasks.map(t => this.renderCard(t)).join('')}
              </div>
              <button class="add-card-btn" data-add-col="${col.id}">+ Dodaj zadanie</button>
            </div>`;
        }).join('')}
      </div>
    `;

    area.querySelectorAll('[data-add-col]').forEach(btn => {
      btn.onclick = () => this.openCreateModal(btn.dataset.addCol);
    });
    area.querySelectorAll('.kanban-card').forEach(card => {
      card.addEventListener('click', () => this.openTaskDetail(card.dataset.taskId));
      card.addEventListener('dragstart', e => { this.draggedTask = card.dataset.taskId; card.classList.add('dragging'); });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
    });
    area.querySelectorAll('[data-drop-zone]').forEach(zone => {
      zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.background = 'var(--bg-hover)'; });
      zone.addEventListener('dragleave', () => { zone.style.background = ''; });
      zone.addEventListener('drop', async e => {
        e.preventDefault();
        zone.style.background = '';
        if (!this.draggedTask) return;
        try {
          await Api.moveTask(this.draggedTask, zone.dataset.dropZone, 0);
          const t = this.tasks.find(x => x.id === this.draggedTask);
          if (t) t.status = zone.dataset.dropZone;
          this.renderKanban(area, this.tasks);
          if (State.socket) State.socket.emit('task:move', { id: this.draggedTask, status: zone.dataset.dropZone });
        } catch(err) { Toast.error(err.message); }
        this.draggedTask = null;
      });
    });
  },

  renderCard(task) {
    const checklist = task.checklist || [];
    const done = checklist.filter(c=>c.done).length;
    const assignees = task.assignees || [];
    return `
      <div class="kanban-card" draggable="true" data-task-id="${task.id}">
        <div class="kanban-card__top">
          <span class="badge ${task.priority==='urgent'?'badge-red':task.priority==='high'?'badge-amber':task.priority==='low'?'badge-gray':'badge-blue'}">${Utils.priorityLabel(task.priority)}</span>
          ${(task.tags||[]).slice(0,2).map(tag=>`<span class="badge badge-purple">${Utils.escapeHtml(tag)}</span>`).join('')}
        </div>
        <div class="kanban-card__title">${Utils.escapeHtml(task.title)}</div>
        <div class="kanban-card__meta">
          <div style="display:flex;align-items:center;gap:8px">
            ${checklist.length?`<div class="kanban-card__checklist">☑ ${done}/${checklist.length}</div>`:''}
            ${task.due_date?`<div class="kanban-card__due ${Utils.isOverdue(task.due_date)&&task.status!=='done'?'overdue':''}">📅 ${Utils.formatDate(task.due_date)}</div>`:''}
          </div>
          <div class="kanban-card__avatars">
            ${assignees.slice(0,3).map(uid=>{const u=State.users.find(x=>x.id===uid);return Utils.avatarHtml(u,'xs');}).join('')}
          </div>
        </div>
      </div>`;
  },

  renderList(area, tasks) {
    area.innerHTML = `
      <div class="card" style="padding:0;overflow:hidden">
        <table class="data-table">
          <thead>
            <tr><th>Zadanie</th><th>Status</th><th>Priorytet</th><th>Termin</th><th>Przypisane</th><th></th></tr>
          </thead>
          <tbody>
            ${tasks.length ? tasks.map(t=>`
              <tr class="table-row" data-id="${t.id}" style="cursor:pointer">
                <td><div style="font-weight:600">${Utils.escapeHtml(t.title)}</div>${t.description?`<div style="font-size:12px;color:var(--text-secondary)">${Utils.escapeHtml(t.description.substring(0,60))}${t.description.length>60?'...':''}</div>`:''}</td>
                <td><span class="badge ${t.status==='done'?'badge-green':t.status==='in_progress'?'badge-blue':t.status==='review'?'badge-amber':'badge-gray'}">${Utils.statusLabel(t.status)}</span></td>
                <td><span class="badge ${t.priority==='urgent'?'badge-red':t.priority==='high'?'badge-amber':'badge-blue'}">${Utils.priorityLabel(t.priority)}</span></td>
                <td class="${Utils.isOverdue(t.due_date)&&t.status!=='done'?'danger':''}">${t.due_date?Utils.formatDate(t.due_date):'-'}</td>
                <td><div style="display:flex">${(t.assignees||[]).slice(0,3).map(uid=>{const u=State.users.find(x=>x.id===uid);return Utils.avatarHtml(u,'xs');}).join('')}</div></td>
                <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();TasksModule.deleteTask('${t.id}')">🗑️</button></td>
              </tr>`).join('') : `<tr><td colspan="6"><div class="empty-state" style="padding:30px"><div class="empty-state__text">Brak zadań</div></div></td></tr>`}
          </tbody>
        </table>
      </div>`;

    area.querySelectorAll('.table-row').forEach(row => {
      row.onclick = () => this.openTaskDetail(row.dataset.id);
    });
  },

  async openTaskDetail(taskId) {
    try {
      const task = await Api.getTask(taskId);
      const checklist = task.checklist || [];
      const overlay = Modal.open(`
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px;flex:1">
            <span style="width:14px;height:14px;border-radius:50%;background:${task.color||'#3B82F6'};flex-shrink:0"></span>
            <div class="modal-title">${Utils.escapeHtml(task.title)}</div>
          </div>
          <button class="icon-btn modal-close-btn">✕</button>
        </div>
        <div class="modal-body" style="padding-top:8px">
          <div style="display:flex;gap:16px;margin-bottom:16px;flex-wrap:wrap">
            <div><div class="field-label">Status</div><select id="td-status" class="field-input" style="width:auto">
              ${this.columns.map(c=>`<option value="${c.id}" ${task.status===c.id?'selected':''}>${c.label}</option>`).join('')}
            </select></div>
            <div><div class="field-label">Priorytet</div><select id="td-priority" class="field-input" style="width:auto">
              <option value="low" ${task.priority==='low'?'selected':''}>Niski</option>
              <option value="medium" ${task.priority==='medium'?'selected':''}>Średni</option>
              <option value="high" ${task.priority==='high'?'selected':''}>Wysoki</option>
              <option value="urgent" ${task.priority==='urgent'?'selected':''}>Pilny</option>
            </select></div>
            <div><div class="field-label">Termin</div><input type="date" class="field-input" id="td-due" value="${task.due_date?task.due_date.split('T')[0]:''}" style="width:auto"></div>
          </div>
          <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="td-desc">${Utils.escapeHtml(task.description||'')}</textarea></div>
          ${checklist.length ? `
            <div class="field-label">Lista kontrolna</div>
            <div id="td-checklist" style="margin-bottom:16px">
              ${checklist.map((item,i)=>`
                <label class="checkbox-row mb-2">
                  <input type="checkbox" ${item.done?'checked':''} data-idx="${i}">
                  <span>${Utils.escapeHtml(item.text)}</span>
                </label>`).join('')}
            </div>` : ''}
          <div class="divider"></div>
          <div class="field-label">Komentarze (${task.comments?.length||0})</div>
          <div id="td-comments" style="margin-bottom:12px">
            ${(task.comments||[]).map(c=>`
              <div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--border-subtle)">
                ${Utils.avatarHtml({first_name:c.first_name,last_name:c.last_name,avatar:c.avatar},'sm')}
                <div><div style="font-size:12.5px;font-weight:600">${Utils.escapeHtml(c.first_name)} ${Utils.escapeHtml(c.last_name)}<span style="font-size:11px;color:var(--text-tertiary);margin-left:8px">${Utils.relativeTime(c.created_at)}</span></div>
                <div style="font-size:13px">${Utils.escapeHtml(c.content)}</div></div>
              </div>`).join('')}
          </div>
          <div style="display:flex;gap:8px">
            <input class="field-input" id="td-new-comment" placeholder="Dodaj komentarz...">
            <button class="btn btn-primary" id="td-add-comment-btn">Wyślij</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-danger-ghost" id="td-delete-btn">Usuń</button>
          <button class="btn btn-secondary modal-close-btn">Zamknij</button>
          <button class="btn btn-primary" id="td-save-btn">Zapisz</button>
        </div>
      `, { size: 'modal-lg' });

      overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
      overlay.querySelectorAll('[data-idx]').forEach(cb => {
        cb.onchange = () => { checklist[+cb.dataset.idx].done = cb.checked; };
      });
      overlay.querySelector('#td-save-btn').onclick = async () => {
        try {
          await Api.updateTask(taskId, { status: overlay.querySelector('#td-status').value, priority: overlay.querySelector('#td-priority').value, due_date: overlay.querySelector('#td-due').value || null, description: overlay.querySelector('#td-desc').value, checklist });
          Toast.success('Zadanie zaktualizowane');
          this.tasks = await Api.getTasks();
          Modal.close(overlay);
          this.renderBoard(document.getElementById('content'));
        } catch(err) { Toast.error(err.message); }
      };
      overlay.querySelector('#td-delete-btn').onclick = () => { Modal.close(overlay); this.deleteTask(taskId); };
      overlay.querySelector('#td-add-comment-btn').onclick = async () => {
        const inp = overlay.querySelector('#td-new-comment');
        if (!inp.value.trim()) return;
        try {
          await Api.addTaskComment(taskId, inp.value.trim());
          inp.value = '';
          Toast.success('Komentarz dodany');
        } catch(err) { Toast.error(err.message); }
      };
    } catch(err) { Toast.error(err.message); }
  },

  openCreateModal(defaultStatus = 'todo') {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowe zadanie</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Tytuł *</label><input class="field-input" id="ct-title" placeholder="Tytuł zadania"></div>
        <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="ct-desc"></textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Status</label><select class="field-input" id="ct-status">
            ${this.columns.map(c=>`<option value="${c.id}" ${c.id===defaultStatus?'selected':''}>${c.label}</option>`).join('')}
          </select></div>
          <div class="field"><label class="field-label">Priorytet</label><select class="field-input" id="ct-priority">
            <option value="low">Niski</option><option value="medium" selected>Średni</option><option value="high">Wysoki</option><option value="urgent">Pilny</option>
          </select></div>
        </div>
        <div class="field-row">
          <div class="field"><label class="field-label">Termin</label><input type="date" class="field-input" id="ct-due"></div>
          <div class="field"><label class="field-label">Komisja</label><select class="field-input" id="ct-commission">
            <option value="">Brak</option>${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
          </select></div>
        </div>
        <div class="field"><label class="field-label">Przypisz do</label>
          <div id="ct-assignees" style="display:flex;flex-wrap:wrap;gap:8px;padding:8px;background:var(--bg-surface-2);border:1px solid var(--border-default);border-radius:var(--radius-md)">
            ${State.users.map(u=>`<label class="checkbox-row"><input type="checkbox" name="assignee" value="${u.id}"> ${Utils.avatarHtml(u,'xs')} <span style="font-size:12.5px">${Utils.escapeHtml(Utils.fullName(u))}</span></label>`).join('')}
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="ct-save-btn">Utwórz zadanie</button>
      </div>
    `, { size: '' });
    overlay.querySelectorAll('.modal-close-btn').forEach(b => b.onclick = () => Modal.close(overlay));
    overlay.querySelector('#ct-save-btn').onclick = async () => {
      const title = overlay.querySelector('#ct-title').value.trim();
      if (!title) { Toast.error('Tytuł jest wymagany'); return; }
      const assignees = [...overlay.querySelectorAll('input[name="assignee"]:checked')].map(c=>c.value);
      try {
        await Api.createTask({ title, description: overlay.querySelector('#ct-desc').value, status: overlay.querySelector('#ct-status').value, priority: overlay.querySelector('#ct-priority').value, due_date: overlay.querySelector('#ct-due').value || null, commission_id: overlay.querySelector('#ct-commission').value || null, assignees });
        Toast.success('Zadanie utworzone');
        this.tasks = await Api.getTasks();
        Modal.close(overlay);
        this.renderBoard(document.getElementById('content'));
        if (State.socket) State.socket.emit('task:update', {});
      } catch(err) { Toast.error(err.message); }
    };
  },

  async deleteTask(taskId) {
    Modal.confirm('Usuń zadanie', 'Czy na pewno chcesz usunąć to zadanie?', async () => {
      try {
        await Api.deleteTask(taskId);
        this.tasks = this.tasks.filter(t=>t.id!==taskId);
        this.renderBoard(document.getElementById('content'));
        Toast.success('Zadanie usunięte');
      } catch(err) { Toast.error(err.message); }
    });
  },

  async refresh() {
    this.tasks = await Api.getTasks();
    const content = document.getElementById('content');
    if (content && State.currentRoute === 'tasks') this.renderBoard(content);
  }
};
