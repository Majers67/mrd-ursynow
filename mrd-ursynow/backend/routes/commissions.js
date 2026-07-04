/**
 * Commissions Routes
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

const rowsToObjects = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    cols.forEach((col, i) => obj[col] = row[i]);
    return obj;
  });
};

// GET /api/commissions
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM commissions ORDER BY name`);
  const commissions = rowsToObjects(result);

  for (const c of commissions) {
    const membersResult = db.exec(`
      SELECT u.id, u.first_name, u.last_name, u.avatar, uc.role
      FROM users u JOIN user_commissions uc ON u.id = uc.user_id
      WHERE uc.commission_id = '${c.id}'
    `);
    c.members = rowsToObjects(membersResult);

    const taskCountResult = db.exec(`SELECT COUNT(*) FROM tasks WHERE commission_id = '${c.id}'`);
    c.task_count = (taskCountResult.length && taskCountResult[0].values[0][0]) || 0;
  }

  res.json(commissions);
});

// GET /api/commissions/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM commissions WHERE id = '${req.params.id}'`);
  const commissions = rowsToObjects(result);
  if (!commissions.length) return res.status(404).json({ error: 'Komisja nie znaleziona' });

  const commission = commissions[0];

  const membersResult = db.exec(`
    SELECT u.id, u.first_name, u.last_name, u.avatar, u.position, uc.role
    FROM users u JOIN user_commissions uc ON u.id = uc.user_id
    WHERE uc.commission_id = '${req.params.id}'
  `);
  commission.members = rowsToObjects(membersResult);

  const tasksResult = db.exec(`SELECT * FROM tasks WHERE commission_id = '${req.params.id}' ORDER BY created_at DESC LIMIT 10`);
  commission.recent_tasks = rowsToObjects(tasksResult);

  const eventsResult = db.exec(`SELECT * FROM events WHERE commission_id = '${req.params.id}' AND start_date >= datetime('now') ORDER BY start_date ASC LIMIT 5`);
  commission.upcoming_events = rowsToObjects(eventsResult);

  res.json(commission);
});

// POST /api/commissions
router.post('/', authenticate, requireAdmin, (req, res) => {
  const { name, description, color, icon } = req.body;
  if (!name) return res.status(400).json({ error: 'Nazwa komisji jest wymagana' });

  const db = getDb();
  const id = uuidv4();

  db.run(`INSERT INTO commissions (id, name, description, color, icon) VALUES (?, ?, ?, ?, ?)`,
    [id, name, description || '', color || '#3B82F6', icon || '📋']);

  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/commissions/:id
router.put('/:id', authenticate, requireAdmin, (req, res) => {
  const { name, description, color, icon, chair_id } = req.body;
  const db = getDb();

  db.run(`UPDATE commissions SET name = ?, description = ?, color = ?, icon = ?, chair_id = ? WHERE id = ?`,
    [name, description, color, icon, chair_id || null, req.params.id]);

  saveDatabase();
  res.json({ message: 'Komisja zaktualizowana' });
});

// DELETE /api/commissions/:id
router.delete('/:id', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM commissions WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Komisja usunięta' });
});

// POST /api/commissions/:id/members
router.post('/:id/members', authenticate, requireAdmin, (req, res) => {
  const { user_id, role } = req.body;
  const db = getDb();

  db.run(`INSERT OR REPLACE INTO user_commissions (user_id, commission_id, role) VALUES (?, ?, ?)`,
    [user_id, req.params.id, role || 'member']);

  saveDatabase();
  res.json({ message: 'Członek dodany' });
});

// DELETE /api/commissions/:id/members/:userId
router.delete('/:id/members/:userId', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM user_commissions WHERE commission_id = ? AND user_id = ?`, [req.params.id, req.params.userId]);
  saveDatabase();
  res.json({ message: 'Członek usunięty' });
});

module.exports = router;
