/**
 * Global Application State
 */
const State = {
  currentUser: null,
  currentRoute: 'dashboard',
  theme: localStorage.getItem('mrd_theme') || 'light',
  socket: null,
  users: [],
  commissions: [],
  channels: [],
  onlineUsers: new Set(),
  activeChannelId: null,

  isAdmin() { return this.currentUser && this.currentUser.role === 'admin'; },

  isPrezydium() {
    return this.currentUser && ['admin','przewodniczacy','wiceprzewodniczacy','sekretarz','prezydium'].includes(this.currentUser.role);
  },

  hasPermission(perm) {
    if (!this.currentUser) return false;
    if (this.currentUser.role === 'admin') return true;
    return (this.currentUser.permissions || []).includes(perm);
  },

  roleLabel(role) {
    const map = {
      admin: 'Administrator',
      przewodniczacy: 'Przewodniczący',
      wiceprzewodniczacy: 'Wiceprzewodniczący',
      sekretarz: 'Sekretarz',
      prezydium: 'Prezydium',
      radny: 'Radny',
      przewodniczacy_komisji: 'Przewod. Komisji',
      czlonek_komisji: 'Członek Komisji',
      gosc: 'Gość',
    };
    return map[role] || role;
  },

  roleBadgeClass(role) {
    const map = {
      admin: 'badge-red',
      przewodniczacy: 'badge-purple',
      wiceprzewodniczacy: 'badge-purple',
      sekretarz: 'badge-blue',
      prezydium: 'badge-blue',
      radny: 'badge-green',
      przewodniczacy_komisji: 'badge-amber',
      czlonek_komisji: 'badge-gray',
      gosc: 'badge-gray',
    };
    return map[role] || 'badge-gray';
  }
};
