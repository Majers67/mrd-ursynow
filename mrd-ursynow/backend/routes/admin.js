/**
 * Admin Panel Routes — full management
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

const rows = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => { const o={}; cols.forEach((c,i)=>o[c]=row[i]); return o; });
};

// GET /api/admin/stats
router.get('/stats', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const get = (sql) => { const r = db.exec(sql); return r.length ? r[0].values[0][0] : 0; };
  res.json({
    stats: {
      total_users: get(`SELECT COUNT(*) FROM users WHERE status='active'`),
      total_tasks: get(`SELECT COUNT(*) FROM tasks`),
      total_documents: get(`SELECT COUNT(*) FROM documents WHERE is_deleted=0`),
      total_messages: get(`SELECT COUNT(*) FROM messages WHERE is_deleted=0`),
      total_events: get(`SELECT COUNT(*) FROM events`),
      total_resolutions: get(`SELECT COUNT(*) FROM resolutions`),
      total_votes: get(`SELECT COUNT(*) FROM votes`),
      total_notes: get(`SELECT COUNT(*) FROM notes`),
    },
    roleDistribution: rows(db.exec(`SELECT role,COUNT(*) as count FROM users WHERE status='active' GROUP BY role ORDER BY count DESC`)),
    tasksByStatus: rows(db.exec(`SELECT status,COUNT(*) as count FROM tasks GROUP BY status`)),
    activeCommissions: rows(db.exec(`SELECT c.name,c.color,c.icon,COUNT(t.id) as task_count FROM commissions c LEFT JOIN tasks t ON c.id=t.commission_id GROUP BY c.id ORDER BY task_count DESC`)),
    messagesPerDay: rows(db.exec(`SELECT date(created_at) as day,COUNT(*) as count FROM messages WHERE created_at>=datetime('now','-7 days') AND is_deleted=0 GROUP BY day ORDER BY day`)),
    recentLogins: rows(db.exec(`SELECT u.first_name,u.last_name,u.last_seen,u.role FROM users u WHERE u.last_seen IS NOT NULL ORDER BY u.last_seen DESC LIMIT 10`)),
  });
});

// GET /api/admin/logs
router.get('/logs', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const { limit=200, action } = req.query;
  let q = `SELECT a.*,u.first_name,u.last_name,u.role FROM activity_log a JOIN users u ON a.user_id=u.id WHERE 1=1`;
  if (action) q += ` AND a.action='${action}'`;
  q += ` ORDER BY a.created_at DESC LIMIT ${parseInt(limit)}`;
  res.json(rows(db.exec(q)));
});

// POST /api/admin/announcements
router.post('/announcements', authenticate, requireAdmin, (req, res) => {
  const { title, content, priority, expires_at } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'Tytuł i treść wymagane' });
  const db = getDb();
  const id = uuidv4();
  db.run(`INSERT INTO announcements (id,title,content,priority,expires_at,created_by) VALUES (?,?,?,?,?,?)`,
    [id, title, content, priority||'normal', expires_at||null, req.user.id]);
  saveDatabase();
  res.status(201).json({ id });
});

// GET /api/admin/announcements
router.get('/announcements', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT a.*,u.first_name,u.last_name FROM announcements a JOIN users u ON a.created_by=u.id ORDER BY a.created_at DESC`);
  res.json(rows(result));
});

// PUT /api/admin/announcements/:id
router.put('/announcements/:id', authenticate, requireAdmin, (req, res) => {
  const { is_active, title, content } = req.body;
  const db = getDb();
  const fields = [];
  const vals = [];
  if (is_active !== undefined) { fields.push('is_active=?'); vals.push(is_active?1:0); }
  if (title !== undefined) { fields.push('title=?'); vals.push(title); }
  if (content !== undefined) { fields.push('content=?'); vals.push(content); }
  if (!fields.length) return res.status(400).json({ error: 'Brak pól do aktualizacji' });
  vals.push(req.params.id);
  db.run(`UPDATE announcements SET ${fields.join(',')} WHERE id=?`, vals);
  saveDatabase();
  res.json({ message: 'Zaktualizowano' });
});

// DELETE /api/admin/announcements/:id
router.delete('/announcements/:id', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM announcements WHERE id=?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Usunięto' });
});

// POST /api/admin/block-user
router.post('/block-user', authenticate, requireAdmin, (req, res) => {
  const { user_id } = req.body;
  if (user_id === req.user.id) return res.status(400).json({ error: 'Nie możesz zablokować samego siebie' });
  const db = getDb();
  db.run(`UPDATE users SET status='inactive',updated_at=CURRENT_TIMESTAMP WHERE id=?`, [user_id]);
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'block_user', `Zablokowano użytkownika ${user_id}`]);
  saveDatabase();
  res.json({ message: 'Użytkownik zablokowany' });
});

// POST /api/admin/unblock-user
router.post('/unblock-user', authenticate, requireAdmin, (req, res) => {
  const { user_id } = req.body;
  const db = getDb();
  db.run(`UPDATE users SET status='active',updated_at=CURRENT_TIMESTAMP WHERE id=?`, [user_id]);
  saveDatabase();
  res.json({ message: 'Użytkownik odblokowany' });
});

// GET /api/admin/export/:type
router.get('/export/:type', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const validTypes = ['users','tasks','documents','events','resolutions','votes'];
  if (!validTypes.includes(req.params.type)) return res.status(400).json({ error: 'Nieprawidłowy typ' });
  const result = db.exec(`SELECT * FROM ${req.params.type}`);
  res.json(rows(result));
});

module.exports = router;
