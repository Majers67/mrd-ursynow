/**
 * Database Seeder
 */

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { DEFAULT_ROLE_PERMISSIONS } = require('../config/rbac');

const seed = async () => {
  const db = getDb();
  const existing = db.exec("SELECT COUNT(*) as c FROM users");
  if (existing[0].values[0][0] > 0) return;

  console.log('🌱 Seeding database...');

  // === SYSTEM ROLES ===
  const systemRoles = [
    { name: 'admin', label: 'Administrator', color: '#EF4444' },
    { name: 'przewodniczacy', label: 'Przewodniczący', color: '#8B5CF6' },
    { name: 'wiceprzewodniczacy', label: 'Wiceprzewodniczący', color: '#6366F1' },
    { name: 'sekretarz', label: 'Sekretarz', color: '#0EA5E9' },
    { name: 'prezydium', label: 'Prezydium', color: '#3B82F6' },
    { name: 'radny', label: 'Radny', color: '#10B981' },
    { name: 'przewodniczacy_komisji', label: 'Przewodniczący Komisji', color: '#F59E0B' },
    { name: 'czlonek_komisji', label: 'Członek Komisji', color: '#64748B' },
    { name: 'gosc', label: 'Gość', color: '#94A3B8' },
  ];

  const roleIds = {};
  for (const r of systemRoles) {
    const id = uuidv4();
    roleIds[r.name] = id;
    const perms = JSON.stringify(DEFAULT_ROLE_PERMISSIONS[r.name] || []);
    db.run(`INSERT INTO roles (id,name,label,color,permissions,is_system) VALUES (?,?,?,?,?,1)`,
      [id, r.name, r.label, r.color, perms]);
  }

  // === USERS ===
  const adminId = uuidv4();
  const przewId = uuidv4();
  const wicePrzewId = uuidv4();
  const sekretarzId = uuidv4();
  const radny1Id = uuidv4();
  const radny2Id = uuidv4();

  const adminPass = bcrypt.hashSync('Admin123!', 10);
  const userPass = bcrypt.hashSync('Radny123!', 10);

  const users = [
    { id: adminId, email: 'admin@mrd-ursynow.pl', username: 'admin', password: adminPass, first_name: 'Admin', last_name: 'Systemu', role: 'admin', position: 'Administrator systemu', term: '2024-2026' },
    { id: przewId, email: 'przewodniczacy@mrd-ursynow.pl', username: 'przewodniczacy', password: userPass, first_name: 'Aleksander', last_name: 'Kowalski', role: 'przewodniczacy', position: 'Przewodniczący MRD Ursynów', term: '2024-2026' },
    { id: wicePrzewId, email: 'wice@mrd-ursynow.pl', username: 'wice', password: userPass, first_name: 'Natalia', last_name: 'Wiśniewska', role: 'wiceprzewodniczacy', position: 'Wiceprzewodnicząca MRD', term: '2024-2026' },
    { id: sekretarzId, email: 'sekretarz@mrd-ursynow.pl', username: 'sekretarz', password: userPass, first_name: 'Tomasz', last_name: 'Zielski', role: 'sekretarz', position: 'Sekretarz MRD', term: '2024-2026' },
    { id: radny1Id, email: 'radny1@mrd-ursynow.pl', username: 'zofia.nowak', password: userPass, first_name: 'Zofia', last_name: 'Nowak', role: 'radny', position: 'Radna, Komisja Kultury', term: '2024-2026' },
    { id: radny2Id, email: 'radny2@mrd-ursynow.pl', username: 'michal.wisniewski', password: userPass, first_name: 'Michał', last_name: 'Wiśniewski', role: 'radny', position: 'Radny, Komisja Sportu', term: '2024-2026' },
  ];

  for (const u of users) {
    db.run(`INSERT INTO users (id,email,username,password,first_name,last_name,role,position,term) VALUES (?,?,?,?,?,?,?,?,?)`,
      [u.id, u.email, u.username, u.password, u.first_name, u.last_name, u.role, u.position, u.term]);
    // Assign role
    const roleId = roleIds[u.role];
    if (roleId) db.run(`INSERT INTO user_roles (user_id,role_id,granted_by) VALUES (?,?,?)`, [u.id, roleId, adminId]);
  }

  // === COMMISSIONS ===
  const commissions = [
    { id: uuidv4(), name: 'Komisja Kultury', description: 'Kultura, sztuka i dziedzictwo', color: '#8B5CF6', icon: '🎭', chair_id: radny1Id },
    { id: uuidv4(), name: 'Komisja Sportu', description: 'Sport, rekreacja i aktywność fizyczna', color: '#EF4444', icon: '⚽', chair_id: radny2Id },
    { id: uuidv4(), name: 'Komisja Promocji', description: 'Promocja dzielnicy i komunikacja', color: '#F59E0B', icon: '📣', chair_id: null },
    { id: uuidv4(), name: 'Komisja Edukacji', description: 'Edukacja, szkolenia i rozwój', color: '#10B981', icon: '📚', chair_id: null },
    { id: uuidv4(), name: 'Komisja Integracji', description: 'Integracja społeczna i wolontariat', color: '#3B82F6', icon: '🤝', chair_id: null },
  ];

  for (const c of commissions) {
    db.run(`INSERT INTO commissions (id,name,description,color,icon,chair_id) VALUES (?,?,?,?,?,?)`,
      [c.id, c.name, c.description, c.color, c.icon, c.chair_id]);
  }

  // Assign members to commissions
  db.run(`INSERT INTO user_commissions (user_id,commission_id,role) VALUES (?,?,?)`, [radny1Id, commissions[0].id, 'chair']);
  db.run(`INSERT INTO user_commissions (user_id,commission_id,role) VALUES (?,?,?)`, [radny2Id, commissions[1].id, 'chair']);
  db.run(`INSERT INTO user_commissions (user_id,commission_id,role) VALUES (?,?,?)`, [przewId, commissions[0].id, 'member']);
  db.run(`INSERT INTO user_commissions (user_id,commission_id,role) VALUES (?,?,?)`, [przewId, commissions[1].id, 'member']);

  // === CHANNELS ===
  const channels = [
    { id: uuidv4(), name: 'ogólny', description: 'Główny kanał dla wszystkich radnych', type: 'public', icon: '💬', allowed_roles: '[]' },
    { id: uuidv4(), name: 'prezydium', description: 'Kanał wewnętrzny prezydium', type: 'private', icon: '👑', allowed_roles: JSON.stringify(['admin','przewodniczacy','wiceprzewodniczacy','sekretarz','prezydium']) },
    { id: uuidv4(), name: 'komisja-kultury', description: 'Komisja Kultury', type: 'commission', icon: '🎭', allowed_roles: '[]', commission_id: commissions[0].id },
    { id: uuidv4(), name: 'komisja-sportu', description: 'Komisja Sportu', type: 'commission', icon: '⚽', allowed_roles: '[]', commission_id: commissions[1].id },
    { id: uuidv4(), name: 'komisja-promocji', description: 'Komisja Promocji', type: 'commission', icon: '📣', allowed_roles: '[]', commission_id: commissions[2].id },
    { id: uuidv4(), name: 'komisja-edukacji', description: 'Komisja Edukacji', type: 'commission', icon: '📚', allowed_roles: '[]', commission_id: commissions[3].id },
    { id: uuidv4(), name: 'komisja-integracji', description: 'Komisja Integracji', type: 'commission', icon: '🤝', allowed_roles: '[]', commission_id: commissions[4].id },
    { id: uuidv4(), name: 'ogłoszenia', description: 'Oficjalne ogłoszenia MRD', type: 'announce', icon: '📢', allowed_roles: '[]' },
    { id: uuidv4(), name: 'losowe', description: 'Nieformalne rozmowy', type: 'public', icon: '😄', allowed_roles: '[]' },
  ];

  for (const ch of channels) {
    db.run(`INSERT INTO channels (id,name,description,type,icon,allowed_roles,commission_id,created_by) VALUES (?,?,?,?,?,?,?,?)`,
      [ch.id, ch.name, ch.description, ch.type, ch.icon, ch.allowed_roles || '[]', ch.commission_id || null, adminId]);
  }

  // Welcome message
  db.run(`INSERT INTO messages (id,channel_id,user_id,content) VALUES (?,?,?,?)`,
    [uuidv4(), channels[0].id, adminId, '👋 Witajcie w platformie MRD Ursynów! System jest gotowy do działania. Zalogujcie się swoimi kontami i zacznijcie korzystać ze wszystkich funkcji.']);

  // Welcome announcement
  db.run(`INSERT INTO announcements (id,title,content,priority,created_by) VALUES (?,?,?,?,?)`,
    [uuidv4(), '🏛️ Witamy na platformie MRD Ursynów!', 'Platforma zarządzania pracą Młodzieżowej Rady Dzielnicy Ursynów jest gotowa. Każdy radny ma własne konto. Zapoznajcie się z dostępnymi modułami.', 'high', adminId]);

  saveDatabase();
  console.log('✅ Database seeded');
  console.log('📧 admin@mrd-ursynow.pl / Admin123!');
  console.log('📧 przewodniczacy@mrd-ursynow.pl / Radny123!');
  console.log('📧 wice@mrd-ursynow.pl / Radny123!');
};

module.exports = { seed };
