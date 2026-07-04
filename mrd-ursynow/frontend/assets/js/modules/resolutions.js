/** Resolutions Module */
window.ResolutionsModule = {
  statuses: [
    {id:'draft',label:'Projekt',cls:'badge-gray'},
    {id:'opinion',label:'Opinia',cls:'badge-blue'},
    {id:'amendment',label:'Poprawki',cls:'badge-amber'},
    {id:'voting',label:'Do głosowania',cls:'badge-purple'},
    {id:'accepted',label:'Przyjęta',cls:'badge-green'},
    {id:'rejected',label:'Odrzucona',cls:'badge-red'},
  ],

  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const resolutions = await Api.getResolutions();
      container.innerHTML = `
        <div class="filters-bar">
          ${this.statuses.map(s=>`<button class="filter-chip" data-status="${s.id}">${s.label}</button>`).join('')}
          <div style="flex:1"></div>
          ${State.isPrezydium()?`<button class="btn btn-primary" id="new-res-btn">+ Nowa uchwała</button>`:''}
        </div>
        <div id="res-list"></div>
      `;
      this.renderList(container, resolutions);
      container.querySelectorAll('.filter-chip').forEach(chip => {
        chip.onclick = async () => {
          container.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active'));
          chip.classList.toggle('active');
          const statusFilter = chip.classList.contains('active') ? chip.dataset.status : '';
          const filtered = await Api.getResolutions(statusFilter ? { status: statusFilter } : {});
          this.renderList(container, filtered);
        };
      });
      if (State.isPrezydium()) container.querySelector('#new-res-btn').onclick = () => this.openCreateModal(container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderList(container, resolutions) {
    const list = container.querySelector('#res-list');
    if (!resolutions.length) {
      list.innerHTML = `<div class="empty-state"><div class="empty-state__icon">📜</div><div class="empty-state__title">Brak uchwał</div></div>`;
      return;
    }
    list.innerHTML = `<div class="card" style="padding:0;overflow:hidden">
      <table class="data-table">
        <thead><tr><th>Numer</th><th>Tytuł</th><th>Status</th><th>Data</th><th>Autor</th><th></th></tr></thead>
        <tbody>
          ${resolutions.map(r => {
            const st = this.statuses.find(s=>s.id===r.status) || this.statuses[0];
            return `<tr style="cursor:pointer" data-rid="${r.id}">
              <td style="white-space:nowrap;color:var(--text-tertiary);font-family:var(--font-mono);font-size:12px">${Utils.escapeHtml(r.number||'—')}</td>
              <td><div style="font-weight:600">${Utils.escapeHtml(r.title)}</div></td>
              <td><span class="badge ${st.cls}">${st.label}</span></td>
              <td>${Utils.formatDate(r.created_at)}</td>
              <td>${Utils.escapeHtml(r.first_name||'')} ${Utils.escapeHtml(r.last_name||'')}</td>
              <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();ResolutionsModule.deleteRes('${r.id}',event.target)">🗑️</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
    list.querySelectorAll('[data-rid]').forEach(r => r.onclick = () => this.openDetail(r.dataset.rid));
  },

  async openDetail(id) {
    try {
      const res = await Api.getResolution(id);
      const st = this.statuses.find(s=>s.id===res.status) || this.statuses[0];
      const history = res.history || [];
      const overlay = Modal.open(`
        <div class="modal-header">
          <div style="flex:1">
            <div style="font-size:11px;color:var(--text-tertiary);font-family:var(--font-mono)">${Utils.escapeHtml(res.number||'BEZ NUMERU')}</div>
            <div class="modal-title">${Utils.escapeHtml(res.title)}</div>
          </div>
          <button class="icon-btn modal-close-btn">✕</button>
        </div>
        <div class="modal-body">
          <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap">
            <span class="badge ${st.cls}">${st.label}</span>
            <span class="text-secondary text-sm">Autor: ${Utils.escapeHtml(res.first_name||'')} ${Utils.escapeHtml(res.last_name||'')}</span>
            <span class="text-secondary text-sm">${Utils.formatDate(res.created_at)}</span>
          </div>
          ${State.isPrezydium()?`
          <div class="field-row">
            <div class="field"><label class="field-label">Numer uchwały</label><input class="field-input" id="rd-number" value="${Utils.escapeHtml(res.number||'')}"></div>
            <div class="field"><label class="field-label">Status</label><select class="field-input" id="rd-status">
              ${this.statuses.map(s=>`<option value="${s.id}" ${res.status===s.id?'selected':''}>${s.label}</option>`).join('')}
            </select></div>
          </div>
          <div class="field"><label class="field-label">Tytuł</label><input class="field-input" id="rd-title" value="${Utils.escapeHtml(res.title)}"></div>
          <div class="field"><label class="field-label">Treść uchwały</label><textarea class="field-textarea" id="rd-content" style="min-height:150px">${Utils.escapeHtml(res.content||'')}</textarea></div>`
          :`<div style="font-size:13.5px;line-height:1.7;white-space:pre-wrap">${Utils.escapeHtml(res.content||'Brak treści')}</div>`}
          ${history.length ? `
            <div class="divider"></div>
            <div class="field-label">Historia zmian</div>
            ${history.map(h=>`<div style="font-size:12px;color:var(--text-secondary);padding:4px 0"><span class="badge ${(this.statuses.find(s=>s.id===h.status)||{cls:'badge-gray'}).cls}">${Utils.statusLabel(h.status)}</span> · ${Utils.formatDateTime(h.date)}</div>`).join('')}
          `:''}
        </div>
        ${State.isPrezydium()?`<div class="modal-footer">
          <button class="btn btn-secondary modal-close-btn">Zamknij</button>
          <button class="btn btn-primary" id="rd-save-btn">Zapisz zmiany</button>
        </div>`:`<div class="modal-footer"><button class="btn btn-secondary modal-close-btn">Zamknij</button></div>`}
      `, { size: '' });
      overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
      if (State.isPrezydium()) {
        overlay.querySelector('#rd-save-btn').onclick = async () => {
          try {
            await Api.updateResolution(id, { title: overlay.querySelector('#rd-title').value, content: overlay.querySelector('#rd-content').value, status: overlay.querySelector('#rd-status').value, number: overlay.querySelector('#rd-number').value });
            Toast.success('Uchwała zaktualizowana');
            Modal.close(overlay);
            this.render(document.getElementById('content'));
          } catch(err) { Toast.error(err.message); }
        };
      }
    } catch(err) { Toast.error(err.message); }
  },

  openCreateModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowa uchwała</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label class="field-label">Numer uchwały</label><input class="field-input" id="nr-number" placeholder="nr X/2024"></div>
          <div class="field"><label class="field-label">Komisja</label><select class="field-input" id="nr-commission">
            <option value="">Brak</option>${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
          </select></div>
        </div>
        <div class="field"><label class="field-label">Tytuł *</label><input class="field-input" id="nr-title" placeholder="Tytuł uchwały"></div>
        <div class="field"><label class="field-label">Treść</label><textarea class="field-textarea" id="nr-content" style="min-height:150px" placeholder="Treść uchwały..."></textarea></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="nr-save-btn">Utwórz</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#nr-save-btn').onclick = async () => {
      const title = overlay.querySelector('#nr-title').value.trim();
      if (!title) { Toast.error('Tytuł jest wymagany'); return; }
      try {
        await Api.createResolution({ title, content: overlay.querySelector('#nr-content').value, number: overlay.querySelector('#nr-number').value, commission_id: overlay.querySelector('#nr-commission').value || null });
        Toast.success('Uchwała utworzona');
        Modal.close(overlay);
        this.render(container);
      } catch(err) { Toast.error(err.message); }
    };
  },

  deleteRes(id, btn) {
    Modal.confirm('Usuń uchwałę','Tej operacji nie można cofnąć.', async () => {
      try { await Api.deleteResolution(id); Toast.success('Usunięto'); this.render(document.getElementById('content')); } catch(err) { Toast.error(err.message); }
    });
  },

  openCreateModal_pub(container) { this.openCreateModal(container); }
};
ResolutionsModule.openCreateModal = ResolutionsModule.openCreateModal;
