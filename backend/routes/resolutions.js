/**
 * Resolutions & Voting Routes
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, requirePrezydium } = require('../middleware/auth');

const rowsToObjects = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    cols.forEach((col, i) => obj[col] = row[i]);
    return obj;
  });
};

// ===== RESOLUTIONS =====

// GET /api/resolutions
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { status, commission_id } = req.query;

  let query = `SELECT r.*, u.first_name, u.last_name FROM resolutions r JOIN users u ON r.created_by = u.id WHERE 1=1`;
  if (status) query += ` AND r.status = '${status}'`;
  if (commission_id) query += ` AND r.commission_id = '${commission_id}'`;
  query += ` ORDER BY r.created_at DESC`;

  const result = db.exec(query);
  const resolutions = rowsToObjects(result);
  for (const r of resolutions) {
    try { r.history = JSON.parse(r.history || '[]'); } catch { r.history = []; }
  }

  res.json(resolutions);
});

// GET /api/resolutions/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT r.*, u.first_name, u.last_name FROM resolutions r JOIN users u ON r.created_by = u.id WHERE r.id = '${req.params.id}'`);
  const resolutions = rowsToObjects(result);
  if (!resolutions.length) return res.status(404).json({ error: 'Uchwała nie znaleziona' });

  const resolution = resolutions[0];
  try { resolution.history = JSON.parse(resolution.history || '[]'); } catch { resolution.history = []; }

  res.json(resolution);
});

// POST /api/resolutions
router.post('/', authenticate, (req, res) => {
  const { number, title, content, commission_id } = req.body;
  if (!title) return res.status(400).json({ error: 'Tytuł uchwały jest wymagany' });

  const db = getDb();
  const id = uuidv4();
  const history = [{ status: 'draft', date: new Date().toISOString(), user: req.user.id }];

  db.run(`
    INSERT INTO resolutions (id, number, title, content, status, commission_id, history, created_by)
    VALUES (?, ?, ?, ?, 'draft', ?, ?, ?)
  `, [id, number || '', title, content || '', commission_id || null, JSON.stringify(history), req.user.id]);

  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/resolutions/:id
router.put('/:id', authenticate, (req, res) => {
  const { title, content, status, number } = req.body;
  const db = getDb();

  const result = db.exec(`SELECT history, status FROM resolutions WHERE id = '${req.params.id}'`);
  if (!result.length) return res.status(404).json({ error: 'Nie znaleziono' });

  let history = [];
  try { history = JSON.parse(result[0].values[0][0] || '[]'); } catch {}
  const oldStatus = result[0].values[0][1];

  if (status && status !== oldStatus) {
    history.push({ status, date: new Date().toISOString(), user: req.user.id });
  }

  db.run(`
    UPDATE resolutions SET title = ?, content = ?, status = ?, number = ?, history = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `, [title, content, status, number, JSON.stringify(history), req.params.id]);

  saveDatabase();
  res.json({ message: 'Uchwała zaktualizowana' });
});

// DELETE /api/resolutions/:id
router.delete('/:id', authenticate, requirePrezydium, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM resolutions WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Uchwała usunięta' });
});

module.exports = router;
