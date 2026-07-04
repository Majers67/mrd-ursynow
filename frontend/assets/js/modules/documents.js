/** Documents Module */
window.DocumentsModule = {
  currentFolderId: null,
  folderStack: [],

  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    this.currentFolderId = null; this.folderStack = [];
    await this.renderContent(container);
  },

  async renderContent(container) {
    try {
      const [folders, docs] = await Promise.all([Api.getFolders(this.currentFolderId), Api.getDocuments({ folder_id: this.currentFolderId || '' })]);
      container.innerHTML = `
        <div class="filters-bar">
          ${this.folderStack.length ? `<button class="btn btn-ghost btn-sm" id="doc-back-btn">← Wstecz</button>` : ''}
          <div style="font-size:13px;color:var(--text-secondary)">
            📁 ${this.folderStack.length ? this.folderStack.map(f=>Utils.escapeHtml(f.name)).join(' / ') : 'Wszystkie dokumenty'}
          </div>
          <div style="flex:1"></div>
          <div class="search-input-wrap"><span class="search-input-wrap__icon">🔍</span><input type="text" id="doc-search" placeholder="Szukaj dokumentów..."></div>
          <button class="btn btn-secondary btn-sm" id="new-folder-btn">📁 Nowy folder</button>
          <button class="btn btn-primary" id="upload-doc-btn">⬆️ Prześlij</button>
          <div class="dropdown">
            <button class="btn btn-ghost btn-sm" id="doc-filter-btn">Filtruj ▾</button>
            <div class="dropdown-menu left">
              <div class="dropdown-item" data-view="all">📁 Wszystkie</div>
              <div class="dropdown-item" data-view="favorite">⭐ Ulubione</div>
              <div class="dropdown-item" data-view="trash">🗑️ Kosz</div>
            </div>
          </div>
        </div>

        ${folders.length ? `<div class="folder-grid mb-4">
          ${folders.map(f=>`
            <div class="folder-card" data-folder-id="${f.id}">
              <span style="font-size:22px">📁</span>
              <span>${Utils.escapeHtml(f.name)}</span>
            </div>`).join('')}
        </div>` : ''}

        ${!docs.length && !folders.length ? `
          <div class="empty-state"><div class="empty-state__icon">📁</div><div class="empty-state__title">Brak dokumentów</div>
          <div class="empty-state__text">Prześlij swój pierwszy dokument</div>
          <button class="btn btn-primary mt-3" onclick="DocumentsModule.openUploadModal()">Prześlij dokument</button></div>
        ` : docs.length ? `
          <div class="doc-grid">
            ${docs.map(d=>`
              <div class="doc-card" data-doc-id="${d.id}">
                <div style="display:flex;justify-content:space-between;align-items:flex-start">
                  <div class="doc-card__icon">${Utils.fileIcon(d.mime_type)}</div>
                  <button class="icon-btn" style="font-size:14px" onclick="event.stopPropagation();DocumentsModule.toggleFav('${d.id}',this)">${d.is_favorite?'⭐':'☆'}</button>
                </div>
                <div class="doc-card__title">${Utils.escapeHtml(d.title)}</div>
                <div class="doc-card__meta">${Utils.fileSize(d.file_size)} · ${Utils.formatDate(d.created_at)}</div>
                <div class="doc-card__meta">${Utils.escapeHtml(d.first_name||'')} ${Utils.escapeHtml(d.last_name||'')}</div>
              </div>`).join('')}
          </div>` : ''}
      `;

      if (container.querySelector('#doc-back-btn')) {
        container.querySelector('#doc-back-btn').onclick = () => { this.folderStack.pop(); this.currentFolderId = this.folderStack.length ? this.folderStack[this.folderStack.length-1].id : null; this.renderContent(container); };
      }
      container.querySelector('#new-folder-btn').onclick = () => this.openNewFolderModal(container);
      container.querySelector('#upload-doc-btn').onclick = () => this.openUploadModal(container);
      container.querySelector('#doc-filter-btn').addEventListener('click', (e) => { e.stopPropagation(); Dropdown.toggle(e.currentTarget, container.querySelector('.dropdown-menu')); });
      container.querySelectorAll('.dropdown-menu [data-view]').forEach(el => {
        el.onclick = async () => {
          Dropdown.closeAll();
          const params = el.dataset.view === 'favorite' ? { favorite: 'true' } : el.dataset.view === 'trash' ? { trash: 'true' } : {};
          const filteredDocs = await Api.getDocuments(params);
          this.renderDocGrid(container, filteredDocs);
        };
      });
      container.querySelectorAll('.folder-card').forEach(card => {
        card.onclick = () => { this.folderStack.push({ id: card.dataset.folderId, name: card.querySelector('span:last-child').textContent }); this.currentFolderId = card.dataset.folderId; this.renderContent(container); };
      });
      container.querySelectorAll('.doc-card').forEach(card => {
        card.onclick = () => this.openDocDetail(card.dataset.docId, docs);
      });

      const searchInput = container.querySelector('#doc-search');
      if (searchInput) searchInput.addEventListener('input', Utils.debounce(async () => {
        const q = searchInput.value;
        if (q.length < 2) { this.renderContent(container); return; }
        const results = await Api.getDocuments({ search: q });
        this.renderDocGrid(container, results);
      }, 300));

    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderDocGrid(container, docs) {
    const grid = container.querySelector('.doc-grid');
    if (!grid) return;
    grid.innerHTML = docs.map(d=>`<div class="doc-card" data-doc-id="${d.id}"><div class="doc-card__icon">${Utils.fileIcon(d.mime_type)}</div><div class="doc-card__title">${Utils.escapeHtml(d.title)}</div><div class="doc-card__meta">${Utils.fileSize(d.file_size)}</div></div>`).join('');
    container.querySelectorAll('.doc-card').forEach(card => {
      card.onclick = () => this.openDocDetail(card.dataset.docId, docs);
    });
  },

  openDocDetail(docId, docs) {
    const doc = docs?.find(d=>d.id===docId);
    if (!doc) return;
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">${Utils.escapeHtml(doc.title)}</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body" style="text-align:center;padding:30px">
        <div style="font-size:64px;margin-bottom:16px">${Utils.fileIcon(doc.mime_type)}</div>
        <div style="font-size:15px;font-weight:600;margin-bottom:8px">${Utils.escapeHtml(doc.file_name||doc.title)}</div>
        <div style="font-size:13px;color:var(--text-secondary);margin-bottom:20px">${Utils.fileSize(doc.file_size)} · ${Utils.formatDate(doc.created_at)}</div>
        <div style="display:flex;gap:10px;justify-content:center">
          <a href="${Utils.escapeHtml(doc.file_path)}" target="_blank" download class="btn btn-primary">⬇️ Pobierz</a>
          ${doc.mime_type?.includes('pdf')?`<a href="${Utils.escapeHtml(doc.file_path)}" target="_blank" class="btn btn-secondary">👁️ Podgląd</a>`:''}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-danger-ghost" id="del-doc-btn">🗑️ Usuń</button>
        <button class="btn btn-secondary modal-close-btn">Zamknij</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#del-doc-btn').onclick = async () => {
      Modal.confirm('Usuń dokument','Przenieść do kosza?',async()=>{await Api.deleteDocument(docId);Toast.success('Przeniesiono do kosza');Modal.close(overlay);this.renderContent(document.getElementById('content'));});
    };
  },

  async toggleFav(docId, btn) {
    const res = await Api.toggleFavoriteDoc(docId);
    btn.textContent = res.is_favorite ? '⭐' : '☆';
  },

  openNewFolderModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowy folder</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Nazwa folderu</label><input class="field-input" id="nf-name" placeholder="np. Protokoły 2024"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="nf-create-btn">Utwórz</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#nf-create-btn').onclick = async () => {
      const name = overlay.querySelector('#nf-name').value.trim();
      if (!name) return;
      await Api.createFolder({ name, parent_id: this.currentFolderId });
      Toast.success('Folder utworzony');
      Modal.close(overlay);
      this.renderContent(container);
    };
  },

  openUploadModal(container) {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Prześlij dokument</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Plik *</label><input type="file" class="field-input" id="up-file"></div>
        <div class="field"><label class="field-label">Tytuł (opcjonalny)</label><input class="field-input" id="up-title"></div>
        <div class="field"><label class="field-label">Komisja</label><select class="field-input" id="up-commission">
          <option value="">Brak</option>${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
        </select></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="up-save-btn">Prześlij</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b=>b.onclick=()=>Modal.close(overlay));
    overlay.querySelector('#up-save-btn').onclick = async () => {
      const fileInput = overlay.querySelector('#up-file');
      if (!fileInput.files.length) { Toast.error('Wybierz plik'); return; }
      const formData = new FormData();
      formData.append('file', fileInput.files[0]);
      formData.append('title', overlay.querySelector('#up-title').value || fileInput.files[0].name);
      formData.append('commission_id', overlay.querySelector('#up-commission').value);
      if (this.currentFolderId) formData.append('folder_id', this.currentFolderId);
      try {
        await Api.uploadDocument(formData);
        Toast.success('Dokument przesłany');
        Modal.close(overlay);
        this.renderContent(container || document.getElementById('content'));
      } catch(err) { Toast.error(err.message); }
    };
  }
};
