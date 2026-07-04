/**
 * Notes Routes - Notion-style wiki/knowledge base
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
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

// GET /api/notes - tree structure (top level)
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { parent_id } = req.query;

  let query = `SELECT n.*, u.first_name, u.last_name FROM notes n JOIN users u ON n.created_by = u.id WHERE 1=1`;
  if (parent_id) query += ` AND n.parent_id = '${parent_id}'`;
  else query += ` AND n.parent_id IS NULL`;
  query += ` ORDER BY n.order_index ASC, n.created_at ASC`;

  const result = db.exec(query);
  res.json(rowsToObjects(result));
});

// GET /api/notes/all - flat list for search
router.get('/all', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT id, title, parent_id, icon FROM notes ORDER BY title`);
  res.json(rowsToObjects(result));
});

// GET /api/notes/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT n.*, u.first_name, u.last_name FROM notes n JOIN users u ON n.created_by = u.id WHERE n.id = '${req.params.id}'`);
  const notes = rowsToObjects(result);
  if (!notes.length) return res.status(404).json({ error: 'Strona nie znaleziona' });

  const note = notes[0];

  // Children
  const childrenResult = db.exec(`SELECT id, title, icon FROM notes WHERE parent_id = '${req.params.id}' ORDER BY order_index`);
  note.children = rowsToObjects(childrenResult);

  // Breadcrumbs
  const breadcrumbs = [];
  let currentParent = note.parent_id;
  while (currentParent) {
    const parentResult = db.exec(`SELECT id, title, parent_id FROM notes WHERE id = '${currentParent}'`);
    if (!parentResult.length || !parentResult[0].values.length) break;
    const p = rowsToObjects(parentResult)[0];
    breadcrumbs.unshift({ id: p.id, title: p.title });
    currentParent = p.parent_id;
  }
  note.breadcrumbs = breadcrumbs;

  res.json(note);
});

// POST /api/notes
router.post('/', authenticate, (req, res) => {
  const { title, content, parent_id, icon, commission_id } = req.body;

  const db = getDb();
  const id = uuidv4();

  const maxOrderResult = db.exec(`SELECT MAX(order_index) FROM notes WHERE parent_id ${parent_id ? `= '${parent_id}'` : 'IS NULL'}`);
  const maxOrder = (maxOrderResult.length && maxOrderResult[0].values[0][0]) || 0;

  db.run(`
    INSERT INTO notes (id, title, content, parent_id, icon, commission_id, order_index, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [id, title || 'Bez tytułu', content || '', parent_id || null, icon || '📄', commission_id || null, maxOrder + 1, req.user.id]);

  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/notes/:id
router.put('/:id', authenticate, (req, res) => {
  const { title, content, icon, cover } = req.body;
  const db = getDb();

  const fields = [];
  const values = [];
  if (title !== undefined) { fields.push('title = ?'); values.push(title); }
  if (content !== undefined) { fields.push('content = ?'); values.push(content); }
  if (icon !== undefined) { fields.push('icon = ?'); values.push(icon); }
  if (cover !== undefined) { fields.push('cover = ?'); values.push(cover); }

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.run(`UPDATE notes SET ${fields.join(', ')} WHERE id = ?`, values);
  saveDatabase();

  res.json({ message: 'Strona zaktualizowana' });
});

// DELETE /api/notes/:id
router.delete('/:id', authenticate, (req, res) => {
  const db = getDb();

  // Recursively delete children
  const deleteRecursive = (id) => {
    const childrenResult = db.exec(`SELECT id FROM notes WHERE parent_id = '${id}'`);
    if (childrenResult.length && childrenResult[0].values.length) {
      for (const row of childrenResult[0].values) {
        deleteRecursive(row[0]);
      }
    }
    db.run(`DELETE FROM notes WHERE id = ?`, [id]);
  };

  deleteRecursive(req.params.id);
  saveDatabase();

  res.json({ message: 'Strona usunięta' });
});

module.exports = router;
