/**
 * Notifications Routes
 */

const express = require('express');
const router = express.Router();
const { getDb, saveDatabase } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const rowsToObjects = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    cols.forEach((col, i) => obj[col] = row[i]);
    return obj;
  });
};

// GET /api/notifications
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM notifications WHERE user_id = '${req.user.id}' ORDER BY created_at DESC LIMIT 50`);
  res.json(rowsToObjects(result));
});

// GET /api/notifications/unread-count
router.get('/unread-count', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT COUNT(*) FROM notifications WHERE user_id = '${req.user.id}' AND is_read = 0`);
  const count = (result.length && result[0].values[0][0]) || 0;
  res.json({ count });
});

// PUT /api/notifications/:id/read
router.put('/:id/read', authenticate, (req, res) => {
  const db = getDb();
  db.run(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
  saveDatabase();
  res.json({ message: 'Oznaczono jako przeczytane' });
});

// PUT /api/notifications/read-all
router.put('/read-all', authenticate, (req, res) => {
  const db = getDb();
  db.run(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, [req.user.id]);
  saveDatabase();
  res.json({ message: 'Wszystkie oznaczono jako przeczytane' });
});

module.exports = router;
