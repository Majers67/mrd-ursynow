/**
 * Socket.io Client — Real-time connection handler
 */

const SocketClient = {
  init() {
    if (!Api.token) return;

    State.socket = io({ auth: { token: Api.token } });

    State.socket.on('connect', () => {
      console.log('🔌 Połączono z serwerem real-time');
    });

    State.socket.on('user:online', ({ userId }) => {
      State.onlineUsers.add(userId);
      document.querySelectorAll(`[data-user-status="${userId}"]`).forEach(el => el.classList.add('online'));
    });

    State.socket.on('user:offline', ({ userId }) => {
      State.onlineUsers.delete(userId);
      document.querySelectorAll(`[data-user-status="${userId}"]`).forEach(el => el.classList.remove('online'));
    });

    State.socket.on('notification:new', (notif) => {
      Toast.info(notif.message, notif.title);
      refreshNotifBadge();
    });

    State.socket.on('message:new', (msg) => {
      if (window.ChatModule && State.activeChannelId === msg.channel_id) {
        window.ChatModule.appendMessage(msg);
      } else {
        refreshChatBadge();
      }
    });

    State.socket.on('message:edit', (msg) => {
      if (window.ChatModule) window.ChatModule.updateMessageInDom(msg);
    });

    State.socket.on('message:delete', (data) => {
      if (window.ChatModule) window.ChatModule.removeMessageFromDom(data.id);
    });

    State.socket.on('message:react', (data) => {
      if (window.ChatModule) window.ChatModule.updateReactions(data.id, data.reactions);
    });

    State.socket.on('typing:start', ({ userId, channelId }) => {
      if (window.ChatModule) window.ChatModule.showTyping(userId, channelId);
    });

    State.socket.on('typing:stop', ({ userId, channelId }) => {
      if (window.ChatModule) window.ChatModule.hideTyping(userId, channelId);
    });

    State.socket.on('task:update', () => {
      if (State.currentRoute === 'tasks' && window.TasksModule) window.TasksModule.refresh();
    });

    State.socket.on('task:move', () => {
      if (State.currentRoute === 'tasks' && window.TasksModule) window.TasksModule.refresh();
    });

    State.socket.on('disconnect', () => {
      console.log('🔌 Rozłączono');
    });
  }
};

async function refreshNotifBadge() {
  try {
    const { count } = await Api.getUnreadCount();
    const dot = document.getElementById('notif-dot');
    if (dot) dot.style.display = count > 0 ? 'block' : 'none';
  } catch {}
}

async function refreshChatBadge() {
  const badge = document.getElementById('chat-badge');
  if (badge) {
    const current = parseInt(badge.textContent) || 0;
    badge.textContent = current + 1;
    badge.style.display = 'inline-block';
  }
}
