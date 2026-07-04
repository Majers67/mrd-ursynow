/** Notes / Wiki Module (Notion-like) */
window.NotesModule = {
  notes: [],
  currentNote: null,
  saveTimer: null,

  async render(container) {
    container.className = 'content no-pad';
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      this.notes = await Api.getNotes();
      container.innerHTML = `
        <div class="notes-layout" style="height:calc(100vh - var(--topbar-h))">
          <div class="notes-tree">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:0 8px 12px">
              <strong style="font-size:13px">Strony</strong>
              <button class="btn btn-primary btn-sm" id="new-root-note-btn">+ Nowa</button>
            </div>
            <div id="notes-tree-list"></div>
          </div>
          <div id="note-editor-area" style="flex:1;display:flex;flex-direction:column">
            <div class="empty-state" style="flex:1;justify-content:center">
              <div class="empty-state__icon">📝</div>
              <div class="empty-state__title">Wybierz stronę</div>
              <div class="empty-state__text">lub utwórz nową, aby zacząć pisać</div>
              <button class="btn btn-primary mt-3" id="new-note-empty-btn">Utwórz stronę</button>
            </div>
          </div>
        </div>
      `;
      this.renderTree(container);
      container.querySelector('#new-root-note-btn').onclick = () => this.createNote(null, container);
      const emptyBtn = container.querySelector('#new-note-empty-btn');
      if (emptyBtn) emptyBtn.onclick = () => this.createNote(null, container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__text">${err.message}</div></div>`;
    }
  },

  renderTree(container) {
    const list = container.querySelector('#notes-tree-list');
    if (!list) return;
    list.innerHTML = this.notes.length ? this.notes.map(n => this.renderTreeItem(n, container)).join('') :
      `<div style="padding:8px 10px;font-size:12.5px;color:var(--text-tertiary)">Brak stron</div>`;
  },

  renderTreeItem(note, container) {
    const isActive = this.currentNote && this.currentNote.id === note.id;
    return `
      <div class="notes-tree-item ${isActive?'active':''}" data-note-id="${note.id}" style="justify-content:space-between">
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${Utils.escapeHtml(note.icon||'📄')} ${Utils.escapeHtml(note.title||'Bez tytułu')}</span>
        <button class="icon-btn" style="font-size:11px;width:20px;height:20px;flex-shrink:0" onclick="event.stopPropagation();NotesModule.deleteNote('${note.id}',event.currentTarget.closest('.notes-layout'))">✕</button>
      </div>`;
  },

  setupTreeEvents(container) {
    container.querySelectorAll('.notes-tree-item[data-note-id]').forEach(el => {
      el.onclick = () => this.openNote(el.dataset.noteId, container);
    });
  },

  async openNote(noteId, container) {
    try {
      const note = await Api.getNote(noteId);
      this.currentNote = note;
      this.renderTree(container);
      this.setupTreeEvents(container);
      const editorArea = container.querySelector('#note-editor-area');
      editorArea.innerHTML = `
        <div class="note-editor" id="active-note-editor">
          ${note.breadcrumbs.length ? `<div class="note-breadcrumb">${note.breadcrumbs.map(b=>`<span>${Utils.escapeHtml(b.title)}</span>`).join(' / ')} /</div>` : ''}
          <div class="note-editor-icon" id="note-icon-display">${note.icon||'📄'}</div>
          <input class="note-editor-title" id="note-title-input" value="${Utils.escapeHtml(note.title||'')}" placeholder="Tytuł strony...">
          <div class="note-editor-content" id="note-content-area" contenteditable="true">${Utils.escapeHtml(note.content||'')}</div>
          <div style="margin-top:24px">
            <button class="btn btn-primary btn-sm" id="add-subpage-btn">+ Podstrona</button>
          </div>
          ${note.children.length ? `
            <div style="margin-top:16px"><div class="field-label">Podstrony</div>
            ${note.children.map(c=>`<div class="notes-tree-item" data-note-id="${c.id}" style="margin:4px 0">${Utils.escapeHtml(c.icon||'📄')} ${Utils.escapeHtml(c.title)}</div>`).join('')}
            </div>` : ''}
        </div>
      `;

      editorArea.querySelector('#add-subpage-btn').onclick = () => this.createNote(noteId, container);
      editorArea.querySelectorAll('[data-note-id]').forEach(el => el.onclick = () => this.openNote(el.dataset.noteId, container));

      const titleInput = editorArea.querySelector('#note-title-input');
      const contentArea = editorArea.querySelector('#note-content-area');

      const autoSave = Utils.debounce(async () => {
        await Api.updateNote(noteId, { title: titleInput.value, content: contentArea.textContent });
        const noteInList = this.notes.find(n=>n.id===noteId);
        if (noteInList) noteInList.title = titleInput.value;
        this.renderTree(container);
        this.setupTreeEvents(container);
      }, 800);

      titleInput.addEventListener('input', autoSave);
      contentArea.addEventListener('input', autoSave);

      contentArea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          document.execCommand('insertHTML', false, '<br><br>');
          e.preventDefault();
        }
      });
    } catch(err) { Toast.error(err.message); }
  },

  async createNote(parentId, container) {
    try {
      const { id } = await Api.createNote({ title: 'Nowa strona', parent_id: parentId });
      this.notes = await Api.getNotes();
      this.renderTree(container);
      this.setupTreeEvents(container);
      await this.openNote(id, container);
    } catch(err) { Toast.error(err.message); }
  },

  async deleteNote(noteId, layout) {
    Modal.confirm('Usuń stronę', 'Czy na pewno chcesz usunąć tę stronę i jej podstrony?', async () => {
      try {
        await Api.deleteNote(noteId);
        if (this.currentNote?.id === noteId) {
          this.currentNote = null;
          const editor = layout.querySelector('#note-editor-area');
          if (editor) editor.innerHTML = `<div class="empty-state" style="flex:1;justify-content:center"><div class="empty-state__icon">📝</div><div class="empty-state__text">Wybierz stronę</div></div>`;
        }
        this.notes = await Api.getNotes();
        this.renderTree(layout);
        this.setupTreeEvents(layout);
        Toast.success('Strona usunięta');
      } catch(err) { Toast.error(err.message); }
    });
  }
};
