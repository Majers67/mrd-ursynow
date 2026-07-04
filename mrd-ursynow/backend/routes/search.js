/**
 * Global Search Routes
 */

const express = require('express');
const router = express.Router();
const { getDb } = require('../config/database');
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

// GET /api/search?q=
router.get('/', authenticate, (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json({ users: [], documents: [], tasks: [], events: [], resolutions: [], notes: [], messages: [] });

  const db = getDb();
  const term = q.replace(/'/g, "''");

  const users = rowsToObjects(db.exec(`
    SELECT id, first_name, last_name, avatar, position FROM users
    WHERE (first_name LIKE '%${term}%' OR last_name LIKE '%${term}%' OR email LIKE '%${term}%') AND status = 'active'
    LIMIT 5
  `));

  const documents = rowsToObjects(db.exec(`
    SELECT id, title, file_name FROM documents
    WHERE title LIKE '%${term}%' AND is_deleted = 0
    LIMIT 5
  `));

  const tasks = rowsToObjects(db.exec(`
    SELECT id, title, status FROM tasks
    WHERE title LIKE '%${term}%'
    LIMIT 5
  `));

  const events = rowsToObjects(db.exec(`
    SELECT id, title, start_date FROM events
    WHERE title LIKE '%${term}%'
    LIMIT 5
  `));

  const resolutions = rowsToObjects(db.exec(`
    SELECT id, title, status FROM resolutions
    WHERE title LIKE '%${term}%'
    LIMIT 5
  `));

  const notes = rowsToObjects(db.exec(`
    SELECT id, title, icon FROM notes
    WHERE title LIKE '%${term}%'
    LIMIT 5
  `));

  const messages = rowsToObjects(db.exec(`
    SELECT m.id, m.content, m.channel_id, u.first_name, u.last_name FROM messages m
    JOIN users u ON m.user_id = u.id
    WHERE m.content LIKE '%${term}%' AND m.is_deleted = 0
    LIMIT 5
  `));

  res.json({ users, documents, tasks, events, resolutions, notes, messages });
});

module.exports = router;
