/**
 * Tasks Routes - Kanban-style task management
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

const parseTaskJson = (task) => {
  try { task.tags = JSON.parse(task.tags || '[]'); } catch { task.tags = []; }
  try { task.assignees = JSON.parse(task.assignees || '[]'); } catch { task.assignees = []; }
  try { task.checklist = JSON.parse(task.checklist || '[]'); } catch { task.checklist = []; }
  try { task.attachments = JSON.parse(task.attachments || '[]'); } catch { task.attachments = []; }
  return task;
};

// GET /api/tasks
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { commission_id, status, assignee } = req.query;

  let query = `SELECT t.*, u.first_name as creator_first_name, u.last_name as creator_last_name
               FROM tasks t JOIN users u ON t.created_by = u.id WHERE 1=1`;

  if (commission_id) query += ` AND t.commission_id = '${commission_id}'`;
  if (status) query += ` AND t.status = '${status}'`;

  query += ` ORDER BY t.order_index ASC, t.created_at DESC`;

  const result = db.exec(query);
  let tasks = rowsToObjects(result).map(parseTaskJson);

  if (assignee) {
    tasks = tasks.filter(t => t.assignees.includes(assignee));
  }

  res.json(tasks);
});

// GET /api/tasks/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`
    SELECT t.*, u.first_name as creator_first_name, u.last_name as creator_last_name
    FROM tasks t JOIN users u ON t.created_by = u.id
    WHERE t.id = '${req.params.id}'
  `);

  const tasks = rowsToObjects(result).map(parseTaskJson);
  if (!tasks.length) return res.status(404).json({ error: 'Zadanie nie znalezione' });

  const task = tasks[0];

  // Comments
  const commentsResult = db.exec(`
    SELECT tc.*, u.first_name, u.last_name, u.avatar
    FROM task_comments tc JOIN users u ON tc.user_id = u.id
    WHERE tc.task_id = '${req.params.id}'
    ORDER BY tc.created_at ASC
  `);
  task.comments = rowsToObjects(commentsResult);

  res.json(task);
});

// POST /api/tasks
router.post('/', authenticate, (req, res) => {
  const { title, description, status, priority, color, tags, assignees, commission_id, due_date, checklist } = req.body;

  if (!title) return res.status(400).json({ error: 'Tytuł zadania jest wymagany' });

  const db = getDb();
  const id = uuidv4();

  // Get max order_index for status column
  const maxOrderResult = db.exec(`SELECT MAX(order_index) FROM tasks WHERE status = '${status || 'todo'}'`);
  const maxOrder = (maxOrderResult.length && maxOrderResult[0].values[0][0]) || 0;

  db.run(`
    INSERT INTO tasks (id, title, description, status, priority, color, tags, assignees, commission_id, due_date, checklist, order_index, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id, title, description || '', status || 'todo', priority || 'medium',
    color || '#3B82F6', JSON.stringify(tags || []), JSON.stringify(assignees || []),
    commission_id || null, due_date || null, JSON.stringify(checklist || []),
    maxOrder + 1, req.user.id
  ]);

  saveDatabase();

  // Notify assignees
  for (const assigneeId of (assignees || [])) {
    if (assigneeId !== req.user.id) {
      db.run(`INSERT INTO notifications (id, user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), assigneeId, 'Nowe zadanie', `Przypisano Ci zadanie: ${title}`, 'task', `/tasks/${id}`]);
    }
  }
  saveDatabase();

  res.status(201).json({ id });
});

// PUT /api/tasks/:id
router.put('/:id', authenticate, (req, res) => {
  const { title, description, status, priority, color, tags, assignees, due_date, checklist, order_index } = req.body;
  const db = getDb();

  const fields = [];
  const values = [];

  if (title !== undefined) { fields.push('title = ?'); values.push(title); }
  if (description !== undefined) { fields.push('description = ?'); values.push(description); }
  if (status !== undefined) { fields.push('status = ?'); values.push(status); }
  if (priority !== undefined) { fields.push('priority = ?'); values.push(priority); }
  if (color !== undefined) { fields.push('color = ?'); values.push(color); }
  if (tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(tags)); }
  if (assignees !== undefined) { fields.push('assignees = ?'); values.push(JSON.stringify(assignees)); }
  if (due_date !== undefined) { fields.push('due_date = ?'); values.push(due_date); }
  if (checklist !== undefined) { fields.push('checklist = ?'); values.push(JSON.stringify(checklist)); }
  if (order_index !== undefined) { fields.push('order_index = ?'); values.push(order_index); }

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.run(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`, values);
  saveDatabase();

  res.json({ message: 'Zadanie zaktualizowane' });
});

// PUT /api/tasks/:id/move (drag & drop)
router.put('/:id/move', authenticate, (req, res) => {
  const { status, order_index } = req.body;
  const db = getDb();

  db.run(`UPDATE tasks SET status = ?, order_index = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [status, order_index, req.params.id]);
  saveDatabase();

  res.json({ message: 'Zadanie przeniesione' });
});

// DELETE /api/tasks/:id
router.delete('/:id', authenticate, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM tasks WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Zadanie usunięte' });
});

// POST /api/tasks/:id/comments
router.post('/:id/comments', authenticate, (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Treść komentarza jest wymagana' });

  const db = getDb();
  const id = uuidv4();

  db.run(`INSERT INTO task_comments (id, task_id, user_id, content) VALUES (?, ?, ?, ?)`,
    [id, req.params.id, req.user.id, content]);

  saveDatabase();
  res.status(201).json({ id });
});

module.exports = router;
