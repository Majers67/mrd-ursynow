/** Chat / Komunikator Module */
window.ChatModule = {
  channels: [],
  currentChannelId: null,
  typingTimers: {},

  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      this.channels = await Api.getChannels();
      const firstChannel = this.channels[0];
      container.innerHTML = `
        <div class="chat-layout" style="height:calc(100vh - var(--topbar-h))">
          <div class="chat-channels">
            <div class="chat-channels-label">Kanały</div>
            ${this.channels.map(ch=>`
              <div class="chat-channel-item" data-channel-id="${ch.id}">
                <span style="font-size:15px">${Utils.escapeHtml(ch.icon||'#')}</span>
                <span>${Utils.escapeHtml(ch.name)}</span>
              </div>`).join('')}
            ${State.isAdmin()?`<div class="chat-channel-item" id="add-channel-btn" style="color:var(--text-tertiary);border:1.5px dashed var(--border-default);margin-top:8px">
              <span>➕</span><span>Nowy kanał</span></div>`:''}
          </div>
          <div class="chat-main" id="chat-main-area">
            <div class="empty-state"><div class="empty-state__icon">💬</div><div class="empty-state__text">Wybierz kanał</div></div>
          </div>
        </div>
      `;

      container.querySelectorAll('.chat-channel-item[data-channel-id]').forEach(el => {
        el.addEventListener('click', () => this.openChannel(el.dataset.channelId, container));
      });

      if (State.isAdmin()) {
        const addBtn = container.querySelector('#add-channel-btn');
        if (addBtn) addBtn.addEventListener('click', () => this.openCreateChannelModal());
      }

      if (firstChannel) this.openChannel(firstChannel.id, container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  async openChannel(channelId, container) {
    this.currentChannelId = channelId;
    State.activeChannelId = channelId;

    if (State.socket) {
      State.socket.emit('channel:join', channelId);
    }

    const ch = this.channels.find(c => c.id === channelId);
    container.querySelectorAll('.chat-channel-item').forEach(el => {
      el.classList.toggle('active', el.dataset.channelId === channelId);
    });

    const main = container.querySelector('#chat-main-area') || document.getElementById('chat-main-area');
    main.innerHTML = `
      <div class="chat-header">
        <span style="font-size:18px">${Utils.escapeHtml(ch?.icon||'#')}</span>
        <div><div class="chat-header__title">${Utils.escapeHtml(ch?.name||'')}</div><div class="chat-header__desc">${Utils.escapeHtml(ch?.description||'')}</div></div>
        <div style="margin-left:auto;display:flex;gap:6px">
          <button class="icon-btn" id="pin-toggle-btn" data-tooltip="Przypięte">📌</button>
        </div>
      </div>
      <div class="chat-messages" id="messages-list"></div>
      <div class="chat-typing" id="typing-indicator"></div>
      <div class="chat-input-area">
        <div class="chat-input-box">
          <button class="icon-btn" id="emoji-btn" style="font-size:18px">😊</button>
          <textarea id="msg-input" placeholder="Napisz wiadomość w #${Utils.escapeHtml(ch?.name||'')}..." rows="1"></textarea>
          <button class="icon-btn" id="send-btn" style="color:var(--accent)">➤</button>
        </div>
      </div>
    `;

    await this.loadMessages(channelId);
    this.setupInputEvents(main, channelId);
  },

  async loadMessages(channelId) {
    const list = document.getElementById('messages-list');
    if (!list) return;
    list.innerHTML = '<div class="page-loader" style="padding:40px"><div class="spinner"></div></div>';
    try {
      const msgs = await Api.getMessages(channelId);
      list.innerHTML = '';
      if (!msgs.length) {
        list.innerHTML = '<div class="empty-state" style="padding:40px"><div class="empty-state__icon">💬</div><div class="empty-state__text">Brak wiadomości. Napisz pierwszą!</div></div>';
        return;
      }
      msgs.forEach(msg => this.renderMessage(msg, list));
      list.scrollTop = list.scrollHeight;
    } catch(err) {
      list.innerHTML = `<div class="empty-state"><div class="empty-state__text">${err.message}</div></div>`;
    }
  },

  renderMessage(msg, container) {
    const isMine = msg.user_id === State.currentUser.id;
    const el = document.createElement('div');
    el.className = 'chat-msg fade-in';
    el.id = `msg-${msg.id}`;
    el.dataset.msgId = msg.id;

    const reactions = msg.reactions || {};
    const reactHtml = Object.entries(reactions).map(([emoji, users]) =>
      `<span class="chat-reaction ${users.includes(State.currentUser.id)?'mine':''}" data-emoji="${Utils.escapeHtml(emoji)}" data-msg-id="${msg.id}">${emoji} ${users.length}</span>`
    ).join('');

    el.innerHTML = `
      <div class="chat-msg__avatar">${Utils.avatarHtml({first_name:msg.first_name,last_name:msg.last_name,avatar:msg.avatar},'sm')}</div>
      <div class="chat-msg__body">
        <div class="chat-msg__head">
          <span class="chat-msg__author">${Utils.escapeHtml(msg.first_name)} ${Utils.escapeHtml(msg.last_name)}</span>
          <span class="chat-msg__time">${Utils.formatDateTime(msg.created_at)}</span>
          ${msg.is_edited?'<span class="chat-msg__edited">(edytowano)</span>':''}
          ${msg.is_pinned?'<span style="font-size:10px">📌</span>':''}
        </div>
        <div class="chat-msg__text">${this.linkify(Utils.escapeHtml(msg.content))}</div>
        ${reactHtml?`<div class="chat-msg__reactions">${reactHtml}</div>`:''}
      </div>
      <div class="chat-msg__actions">
        <button data-tooltip="Reakcja" onclick="ChatModule.openEmojiPicker('${msg.id}')">😊</button>
        ${isMine?`<button data-tooltip="Edytuj" onclick="ChatModule.openEditModal('${msg.id}')">✏️</button>`:''}
        <button data-tooltip="Przypnij" onclick="ChatModule.pinMsg('${msg.id}')">📌</button>
        ${(isMine||State.isAdmin())?`<button data-tooltip="Usuń" onclick="ChatModule.deleteMsg('${msg.id}')">🗑️</button>`:''}
      </div>
    `;

    if (container) container.appendChild(el);

    el.querySelectorAll('.chat-reaction').forEach(r => {
      r.addEventListener('click', async () => {
        try {
          const res = await Api.reactMessage(r.dataset.msgId, r.dataset.emoji);
          this.updateReactions(r.dataset.msgId, res.reactions);
          if (State.socket) State.socket.emit('message:react', { id: r.dataset.msgId, channel_id: this.currentChannelId, reactions: res.reactions });
        } catch {}
      });
    });

    return el;
  },

  appendMessage(msg) {
    const list = document.getElementById('messages-list');
    if (!list) return;
    const empty = list.querySelector('.empty-state');
    if (empty) empty.remove();
    const el = this.renderMessage(msg, null);
    list.appendChild(el);
    list.scrollTop = list.scrollHeight;
  },

  updateMessageInDom(msg) {
    const el = document.getElementById(`msg-${msg.id}`);
    if (el) {
      const textEl = el.querySelector('.chat-msg__text');
      if (textEl) textEl.textContent = msg.content;
    }
  },

  removeMessageFromDom(msgId) {
    const el = document.getElementById(`msg-${msgId}`);
    if (el) el.remove();
  },

  updateReactions(msgId, reactions) {
    const el = document.getElementById(`msg-${msgId}`);
    if (!el) return;
    let reactContainer = el.querySelector('.chat-msg__reactions');
    const html = Object.entries(reactions).map(([emoji, users]) =>
      `<span class="chat-reaction ${users.includes(State.currentUser.id)?'mine':''}" data-emoji="${Utils.escapeHtml(emoji)}" data-msg-id="${msgId}">${emoji} ${users.length}</span>`
    ).join('');
    if (!reactContainer) {
      reactContainer = document.createElement('div');
      reactContainer.className = 'chat-msg__reactions';
      el.querySelector('.chat-msg__body').appendChild(reactContainer);
    }
    reactContainer.innerHTML = html;
    reactContainer.querySelectorAll('.chat-reaction').forEach(r => {
      r.addEventListener('click', async () => {
        const res = await Api.reactMessage(r.dataset.msgId, r.dataset.emoji);
        this.updateReactions(r.dataset.msgId, res.reactions);
      });
    });
  },

  showTyping(userId, channelId) {
    if (channelId !== this.currentChannelId || userId === State.currentUser.id) return;
    const user = State.users.find(u => u.id === userId);
    const el = document.getElementById('typing-indicator');
    if (el) el.textContent = `${user ? Utils.fullName(user) : 'Ktoś'} pisze...`;
  },

  hideTyping(userId, channelId) {
    const el = document.getElementById('typing-indicator');
    if (el) el.textContent = '';
  },

  setupInputEvents(main, channelId) {
    const input = document.getElementById('msg-input');
    const sendBtn = document.getElementById('send-btn');
    if (!input || !sendBtn) return;

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage(channelId, input);
      }
    });

    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
      if (State.socket) {
        State.socket.emit('typing:start', { channelId });
        clearTimeout(this._typingTimer);
        this._typingTimer = setTimeout(() => State.socket.emit('typing:stop', { channelId }), 2000);
      }
    });

    sendBtn.addEventListener('click', () => this.sendMessage(channelId, input));

    const emojiBtn = document.getElementById('emoji-btn');
    if (emojiBtn) {
      emojiBtn.addEventListener('click', () => this.openEmojiPickerForInput(input));
    }
  },

  async sendMessage(channelId, input) {
    const content = input.value.trim();
    if (!content) return;
    input.value = '';
    input.style.height = 'auto';
    try {
      const msg = await Api.sendMessage(channelId, { content });
      this.appendMessage({ ...msg, first_name: State.currentUser.first_name, last_name: State.currentUser.last_name, avatar: State.currentUser.avatar, user_id: State.currentUser.id });
      if (State.socket) State.socket.emit('message:new', msg);
    } catch(err) { Toast.error(err.message); }
  },

  openEmojiPicker(msgId) {
    const emojis = ['👍','❤️','😂','😮','😢','🎉','✅','🔥','👏','💯','🤝','💪'];
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Wybierz reakcję</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body"><div style="display:flex;flex-wrap:wrap;gap:10px">
        ${emojis.map(e=>`<button class="emoji-pick-btn" data-emoji="${e}" style="font-size:26px;padding:8px;border-radius:8px;background:var(--bg-surface-2)">${e}</button>`).join('')}
      </div></div>
    `);
    overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
    overlay.querySelectorAll('.emoji-pick-btn').forEach(btn => {
      btn.onclick = async () => {
        try {
          const res = await Api.reactMessage(msgId, btn.dataset.emoji);
          this.updateReactions(msgId, res.reactions);
          if (State.socket) State.socket.emit('message:react', { id: msgId, channel_id: this.currentChannelId, reactions: res.reactions });
        } catch {}
        Modal.close(overlay);
      };
    });
  },

  openEmojiPickerForInput(input) {
    const emojis = ['😊','👍','❤️','😂','😮','🎉','✅','🔥','👏','💯','🤝','💪','📌','📅','✍️','🏆'];
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Emoji</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body"><div style="display:flex;flex-wrap:wrap;gap:10px">
        ${emojis.map(e=>`<button class="emoji-pick-btn" data-emoji="${e}" style="font-size:26px;padding:8px;border-radius:8px;background:var(--bg-surface-2)">${e}</button>`).join('')}
      </div></div>
    `);
    overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
    overlay.querySelectorAll('.emoji-pick-btn').forEach(btn => {
      btn.onclick = () => { input.value += btn.dataset.emoji; input.focus(); Modal.close(overlay); };
    });
  },

  openEditModal(msgId) {
    const msgEl = document.getElementById(`msg-${msgId}`);
    const currentText = msgEl ? msgEl.querySelector('.chat-msg__text')?.textContent : '';
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Edytuj wiadomość</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <textarea class="field-textarea" id="edit-msg-content" style="min-height:80px">${Utils.escapeHtml(currentText)}</textarea>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="save-edit-btn">Zapisz</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b => b.onclick = () => Modal.close(overlay));
    overlay.querySelector('#save-edit-btn').onclick = async () => {
      const content = overlay.querySelector('#edit-msg-content').value.trim();
      try {
        await Api.editMessage(msgId, content);
        this.updateMessageInDom({ id: msgId, content });
        if (State.socket) State.socket.emit('message:edit', { id: msgId, content, channel_id: this.currentChannelId });
        Modal.close(overlay);
      } catch(err) { Toast.error(err.message); }
    };
  },

  async deleteMsg(msgId) {
    Modal.confirm('Usuń wiadomość', 'Czy na pewno chcesz usunąć tę wiadomość?', async () => {
      try {
        await Api.deleteMessage(msgId);
        this.removeMessageFromDom(msgId);
        if (State.socket) State.socket.emit('message:delete', { id: msgId, channel_id: this.currentChannelId });
      } catch(err) { Toast.error(err.message); }
    });
  },

  async pinMsg(msgId) {
    try {
      await Api.pinMessage(msgId);
      Toast.success('Zaktualizowano status przypięcia');
    } catch(err) { Toast.error(err.message); }
  },

  openCreateChannelModal() {
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowy kanał</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Nazwa</label><input class="field-input" id="nc-name" placeholder="np. projekty"></div>
        <div class="field"><label class="field-label">Opis</label><input class="field-input" id="nc-desc"></div>
        <div class="field"><label class="field-label">Emoji / Ikona</label><input class="field-input" id="nc-icon" placeholder="💬" style="width:80px"></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="create-ch-btn">Utwórz</button>
      </div>
    `);
    overlay.querySelectorAll('.modal-close-btn').forEach(b => b.onclick = () => Modal.close(overlay));
    overlay.querySelector('#create-ch-btn').onclick = async () => {
      try {
        await Api.createChannel({ name: overlay.querySelector('#nc-name').value, description: overlay.querySelector('#nc-desc').value, icon: overlay.querySelector('#nc-icon').value || '#' });
        Toast.success('Kanał utworzony');
        Modal.close(overlay);
        this.channels = await Api.getChannels();
      } catch(err) { Toast.error(err.message); }
    };
  },

  linkify(text) {
    return text.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" style="color:var(--accent);text-decoration:underline">$1</a>');
  }
};
