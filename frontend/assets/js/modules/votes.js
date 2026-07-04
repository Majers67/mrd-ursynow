/** Votes Module */
window.VotesModule = {
  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      const votes = await Api.getVotes();
      container.innerHTML = `
        <div class="filters-bar">
          <button class="filter-chip active" data-status="">Wszystkie</button>
          <button class="filter-chip" data-status="open">Otwarte</button>
          <button class="filter-chip" data-status="closed">Zamknięte</button>
          <div style="flex:1"></div>
          ${State.isPrezydium()?`<button class="btn btn-primary" id="new-vote-btn">+ Nowe głosowanie</button>`:''}
        </div>
        <div id="votes-list"></div>
      `;
      this.renderList(container, votes);
      container.querySelectorAll('.filter-chip').forEach(chip => {
        chip.onclick = async () => {
          container.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active'));
          chip.classList.add('active');
          const filtered = await Api.getVotes(chip.dataset.status ? { status: chip.dataset.status } : {});
          this.renderList(container, filtered);
        };
      });
      if (State.isPrezydium()) {
        container.querySelector('#new-vote-btn').onclick = () => this.openCreateModal(container);
      }
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderList(container, votes) {
    const list = container.querySelector('#votes-list');
    if (!votes.length) {
      list.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🗳️</div><div class="empty-state__title">Brak głosowań</div></div>`;
      return;
    }
    list.innerHTML = votes.map(v => {
      const total = v.total_votes || 0;
      const options = v.options || [];
      const results = v.results || {};
      return `
        <div class="card vote-card" data-vote-id="${v.id}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px">
            <div>
              <div style="font-family:var(--font-display);font-size:15px;font-weight:600">${Utils.escapeHtml(v.title)}</div>
              ${v.description?`<div style="font-size:13px;color:var(--text-secondary);margin-top:2px">${Utils.escapeHtml(v.description)}</div>`:''}
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              <span class="badge ${v.status==='open'?'badge-green':'badge-gray'}">${v.status==='open'?'Otwarte':'Zamknięte'}</span>
              <span class="badge ${v.type==='anonimowe'?'badge-purple':'badge-blue'}">${v.type==='anonimowe'?'Anonimowe':'Jawne'}</span>
            </div>
          </div>

          <div class="vote-options">
            ${options.map(opt => {
              const count = results[opt] || 0;
              const pct = total > 0 ? Math.round(count/total*100) : 0;
              const isSelected = v.user_voted === opt;
              return `
                <div class="vote-option ${isSelected?'selected':''} ${v.status==='open'&&!v.user_voted?'vote-clickable':''}"
                  data-vote-id="${v.id}" data-choice="${Utils.escapeHtml(opt)}"
                  style="cursor:${v.status==='open'&&!v.user_voted?'pointer':'default'}">
                  <div class="vote-option__bar" style="width:${pct}%"></div>
                  <span class="vote-option__label">${Utils.escapeHtml(opt)} ${isSelected?'✓':''}</span>
                  <span class="vote-option__pct">${count} głosów (${pct}%)</span>
                </div>`;
            }).join('')}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px">
            <div style="font-size:12px;color:var(--text-tertiary)">
              Głosów: ${total} · ${Utils.formatDate(v.created_at)}
              ${v.user_voted?` · Twój głos: <strong>${Utils.escapeHtml(v.user_voted)}</strong>`:''}
            </div>
            <div style="display:flex;gap:8px">
              ${State.isPrezydium()&&v.status==='open'?`<button class="btn btn-secondary btn-sm close-vote-btn" data-vid="${v.id}">Zamknij</button>`:''}
            </div>
          </div>
        </div>`;
    }).join('');

    list.querySelectorAll('.vote-option.vote-clickable').forEach(opt => {
      opt.onclick = async () => {
        if (opt.dataset.choice) {
          try {
            await Api.castVote(opt.dataset.voteId, opt.dataset.choice);
            Toast.success(`Zagłosowano: ${opt.dataset.choice}`);
            const votes = await Api.getVotes();
            this.renderList(container, votes);
          } catch(err) { Toast.error(err.message); }
        }
      };
    });

    list.querySelectorAll('.close-vote-btn').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        Modal.confirm('Zamknij głosowanie', 'Czy na pewno chcesz zamknąć to głosowanie? Tej operacji nie można cofnąć.', async () => {
          try {
            await Api.closeVote(btn.dataset.vid);
            Toast.success('Głosowanie zamknięte');
            const votes = await Api.getVotes();
            this.renderList(container, votes);
          } catch(err) { Toast.error(err.message); }
        });
      };
    });
  },

  openCreateModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowe głosowanie</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Tytuł *</label><input class="field-input" id="nv-title" placeholder="Temat głosowania"></div>
        <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="nv-desc" style="min-height:70px"></textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Typ głosowania</label>
            <select class="field-input" id="nv-type">
              <option value="jawne">Jawne</option>
              <option value="anonimowe">Anonimowe</option>
            </select>
          </div>
          <div class="field"><label class="field-label">Data zakończenia</label>
            <input type="datetime-local" class="field-input" id="nv-end">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Opcje głosowania</label>
          <div id="nv-options-list">
            <div class="flex gap-2 mb-2"><input class="field-input" value="Tak" placeholder="Opcja 1"><button class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">✕</button></div>
            <div class="flex gap-2 mb-2"><input class="field-input" value="Nie" placeholder="Opcja 2"><button class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">✕</button></div>
            <div class="flex gap-2 mb-2"><input class="field-input" value="Wstrzymuję się" placeholder="Opcja 3"><button class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">✕</button></div>
          </div>
          <button class="btn btn-secondary btn-sm mt-2" id="add-option-btn">+ Dodaj opcję</button>
        </div>
        <div class="field"><label class="field-label">Komisja</label>
          <select class="field-input" id="nv-commission">
            <option value="">Brak</option>
            ${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="nv-save-btn">Utwórz głosowanie</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#add-option-btn').onclick = () => {
      const row = document.createElement('div');
      row.className = 'flex gap-2 mb-2';
      row.innerHTML = `<input class="field-input" placeholder="Opcja..."><button class="btn btn-ghost btn-sm" onclick="this.parentElement.remove()">✕</button>`;
      overlay.querySelector('#nv-options-list').appendChild(row);
    };
    overlay.querySelector('#nv-save-btn').onclick = async () => {
      const title = overlay.querySelector('#nv-title').value.trim();
      if (!title) { Toast.error('Tytuł jest wymagany'); return; }
      const options = [...overlay.querySelectorAll('#nv-options-list input')].map(i=>i.value.trim()).filter(Boolean);
      if (options.length < 2) { Toast.error('Dodaj co najmniej 2 opcje'); return; }
      try {
        await Api.createVote({ title, description: overlay.querySelector('#nv-desc').value, type: overlay.querySelector('#nv-type').value, options, end_date: overlay.querySelector('#nv-end').value || null, commission_id: overlay.querySelector('#nv-commission').value || null });
        Toast.success('Głosowanie utworzone');
        Modal.close(overlay);
        this.render(container);
      } catch(err) { Toast.error(err.message); }
    };
  }
};
