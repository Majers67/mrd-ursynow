/**
 * API Client — wrapper for all backend requests
 */

const API_BASE = '/api';

const Api = {
  token: localStorage.getItem('mrd_token') || null,

  setToken(token) {
    this.token = token;
    if (token) localStorage.setItem('mrd_token', token);
    else localStorage.removeItem('mrd_token');
  },

  async request(method, path, body, isFormData = false) {
    const headers = {};
    if (!isFormData) headers['Content-Type'] = 'application/json';
    if (this.token) headers['Authorization'] = `Bearer ${this.token}`;

    const opts = { method, headers };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);

    const res = await fetch(`${API_BASE}${path}`, opts);

    if (res.status === 401) {
      this.setToken(null);
      window.location.reload();
      throw new Error('Sesja wygasła');
    }

    const contentType = res.headers.get('content-type');
    const data = contentType && contentType.includes('application/json') ? await res.json() : null;

    if (!res.ok) {
      throw new Error((data && data.error) || 'Wystąpił błąd');
    }

    return data;
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  delete(path) { return this.request('DELETE', path); },
  upload(path, formData) { return this.request('POST', path, formData, true); },

  // ===== Auth =====
  login(identifier, password) { return this.post('/auth/login', { login: identifier, password }); },
  logout() { return this.post('/auth/logout'); },
  me() { return this.get('/auth/me'); },
  updateProfile(data) { return this.put('/auth/profile', data); },
  changePassword(data) { return this.put('/auth/password', data); },

  // ===== Users =====
  getUsers() { return this.get('/users'); },
  getUser(id) { return this.get(`/users/${id}`); },
  createUser(data) { return this.post('/users', data); },
  updateUser(id, data) { return this.put(`/users/${id}`, data); },
  deleteUser(id) { return this.delete(`/users/${id}`); },
  uploadAvatar(formData) { return this.upload('/users/avatar', formData); },
  updateUserCommissions(id, commissions) { return this.put(`/users/${id}/commissions`, { commissions }); },

  // ===== Channels & Messages =====
  getChannels() { return this.get('/channels'); },
  createChannel(data) { return this.post('/channels', data); },
  getMessages(channelId, before) { return this.get(`/channels/${channelId}/messages${before ? `?before=${before}` : ''}`); },
  sendMessage(channelId, data) { return this.post(`/channels/${channelId}/messages`, data); },
  editMessage(msgId, content) { return this.put(`/channels/messages/${msgId}`, { content }); },
  deleteMessage(msgId) { return this.delete(`/channels/messages/${msgId}`); },
  reactMessage(msgId, emoji) { return this.post(`/channels/messages/${msgId}/react`, { emoji }); },
  pinMessage(msgId) { return this.put(`/channels/messages/${msgId}/pin`); },

  // ===== Tasks =====
  getTasks(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.get(`/tasks${qs ? `?${qs}` : ''}`);
  },
  getTask(id) { return this.get(`/tasks/${id}`); },
  createTask(data) { return this.post('/tasks', data); },
  updateTask(id, data) { return this.put(`/tasks/${id}`, data); },
  moveTask(id, status, order_index) { return this.put(`/tasks/${id}/move`, { status, order_index }); },
  deleteTask(id) { return this.delete(`/tasks/${id}`); },
  addTaskComment(id, content) { return this.post(`/tasks/${id}/comments`, { content }); },

  // ===== Events =====
  getEvents(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.get(`/events${qs ? `?${qs}` : ''}`);
  },
  getEvent(id) { return this.get(`/events/${id}`); },
  createEvent(data) { return this.post('/events', data); },
  updateEvent(id, data) { return this.put(`/events/${id}`, data); },
  deleteEvent(id) { return this.delete(`/events/${id}`); },
  setAttendance(id, status) { return this.post(`/events/${id}/attendance`, { status }); },

  // ===== Documents =====
  getDocuments(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.get(`/documents${qs ? `?${qs}` : ''}`);
  },
  getFolders(parentId) { return this.get(`/documents/folders${parentId ? `?parent_id=${parentId}` : ''}`); },
  createFolder(data) { return this.post('/documents/folders', data); },
  uploadDocument(formData) { return this.upload('/documents/upload', formData); },
  updateDocument(id, data) { return this.put(`/documents/${id}`, data); },
  toggleFavoriteDoc(id) { return this.put(`/documents/${id}/favorite`); },
  deleteDocument(id) { return this.delete(`/documents/${id}`); },
  restoreDocument(id) { return this.put(`/documents/${id}/restore`); },
  permanentDeleteDocument(id) { return this.delete(`/documents/${id}/permanent`); },

  // ===== Resolutions =====
  getResolutions(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.get(`/resolutions${qs ? `?${qs}` : ''}`);
  },
  getResolution(id) { return this.get(`/resolutions/${id}`); },
  createResolution(data) { return this.post('/resolutions', data); },
  updateResolution(id, data) { return this.put(`/resolutions/${id}`, data); },
  deleteResolution(id) { return this.delete(`/resolutions/${id}`); },

  // ===== Votes =====
  getVotes(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.get(`/votes${qs ? `?${qs}` : ''}`);
  },
  getVote(id) { return this.get(`/votes/${id}`); },
  createVote(data) { return this.post('/votes', data); },
  castVote(id, choice) { return this.post(`/votes/${id}/vote`, { choice }); },
  closeVote(id) { return this.put(`/votes/${id}/close`); },

  // ===== Commissions =====
  getCommissions() { return this.get('/commissions'); },
  getCommission(id) { return this.get(`/commissions/${id}`); },
  createCommission(data) { return this.post('/commissions', data); },
  updateCommission(id, data) { return this.put(`/commissions/${id}`, data); },
  deleteCommission(id) { return this.delete(`/commissions/${id}`); },
  addCommissionMember(id, user_id, role) { return this.post(`/commissions/${id}/members`, { user_id, role }); },
  removeCommissionMember(id, userId) { return this.delete(`/commissions/${id}/members/${userId}`); },

  // ===== Notes =====
  getNotes(parentId) { return this.get(`/notes${parentId ? `?parent_id=${parentId}` : ''}`); },
  getAllNotes() { return this.get('/notes/all'); },
  getNote(id) { return this.get(`/notes/${id}`); },
  createNote(data) { return this.post('/notes', data); },
  updateNote(id, data) { return this.put(`/notes/${id}`, data); },
  deleteNote(id) { return this.delete(`/notes/${id}`); },

  // ===== Notifications =====
  getNotifications() { return this.get('/notifications'); },
  getUnreadCount() { return this.get('/notifications/unread-count'); },
  markNotifRead(id) { return this.put(`/notifications/${id}/read`); },
  markAllNotifRead() { return this.put('/notifications/read-all'); },

  // ===== Search =====
  search(query) { return this.get(`/search?q=${encodeURIComponent(query)}`); },

  // ===== Dashboard =====
  getDashboard() { return this.get('/dashboard'); },

  // ===== Admin =====
  getAdminStats() { return this.get('/admin/stats'); },
  getAdminLogs() { return this.get('/admin/logs'); },
  createAnnouncement(data) { return this.post('/admin/announcements', data); },
  updateAnnouncement(id, data) { return this.put(`/admin/announcements/${id}`, data); },
  exportData(type) { return this.get(`/admin/export/${type}`); },
};

// ===== Extended API methods =====
Object.assign(Api, {
  // Roles
  getRoles() { return this.get('/roles'); },
  getPermissions() { return this.get('/roles/permissions'); },
  createRole(data) { return this.post('/roles', data); },
  updateRole(id, data) { return this.put(`/roles/${id}`, data); },
  deleteRole(id) { return this.delete(`/roles/${id}`); },
  getUserRoles(userId) { return this.get(`/roles/user/${userId}`); },
  setUserRoles(userId, role_ids) { return this.put(`/roles/user/${userId}`, { role_ids }); },

  // Admin extras
  blockUser(userId) { return this.post('/admin/block-user', { user_id: userId }); },
  unblockUser(userId) { return this.post('/admin/unblock-user', { user_id: userId }); },
  resetPassword(userId, new_password) { return this.post('/auth/reset-password', { user_id: userId, new_password }); },
  getAnnouncements() { return this.get('/admin/announcements'); },
  deleteAnnouncement(id) { return this.delete(`/admin/announcements/${id}`); },
});

// ===== Extended API methods =====
Object.assign(Api, {
  // Roles
  getRoles() { return this.get('/roles'); },
  getPermissions() { return this.get('/roles/permissions'); },
  createRole(data) { return this.post('/roles', data); },
  updateRole(id, data) { return this.put(`/roles/${id}`, data); },
  deleteRole(id) { return this.delete(`/roles/${id}`); },
  getUserRoles(userId) { return this.get(`/roles/user/${userId}`); },
  setUserRoles(userId, role_ids) { return this.put(`/roles/user/${userId}`, { role_ids }); },

  // Admin extra
  resetPassword(userId, new_password) { return this.post('/auth/reset-password', { user_id: userId, new_password }); },
  blockUser(userId) { return this.post('/admin/block-user', { user_id: userId }); },
  unblockUser(userId) { return this.post('/admin/unblock-user', { user_id: userId }); },
  getAnnouncements() { return this.get('/admin/announcements'); },
  deleteAnnouncement(id) { return this.delete(`/admin/announcements/${id}`); },
});
