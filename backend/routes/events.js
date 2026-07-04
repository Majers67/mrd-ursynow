/**
 * Events / Calendar Routes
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

// GET /api/events
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { start, end, commission_id } = req.query;

  let query = `SELECT e.*, u.first_name as creator_first_name, u.last_name as creator_last_name
               FROM events e JOIN users u ON e.created_by = u.id WHERE 1=1`;

  if (start) query += ` AND e.start_date >= '${start}'`;
  if (end) query += ` AND e.start_date <= '${end}'`;
  if (commission_id) query += ` AND e.commission_id = '${commission_id}'`;

  query += ` ORDER BY e.start_date ASC`;

  const result = db.exec(query);
  const events = rowsToObjects(result);

  for (const e of events) {
    try { e.attendees = JSON.parse(e.attendees || '[]'); } catch { e.attendees = []; }
    try { e.reminders = JSON.parse(e.reminders || '[]'); } catch { e.reminders = []; }
  }

  res.json(events);
});

// GET /api/events/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM events WHERE id = '${req.params.id}'`);
  const events = rowsToObjects(result);
  if (!events.length) return res.status(404).json({ error: 'Wydarzenie nie znalezione' });

  const event = events[0];
  try { event.attendees = JSON.parse(event.attendees || '[]'); } catch { event.attendees = []; }
  try { event.reminders = JSON.parse(event.reminders || '[]'); } catch { event.reminders = []; }

  // Attendance
  const attResult = db.exec(`
    SELECT a.*, u.first_name, u.last_name, u.avatar
    FROM attendance a JOIN users u ON a.user_id = u.id
    WHERE a.event_id = '${req.params.id}'
  `);
  event.attendance = rowsToObjects(attResult);

  res.json(event);
});

// POST /api/events
router.post('/', authenticate, (req, res) => {
  const { title, description, type, start_date, end_date, location, color, all_day, commission_id, attendees, reminders } = req.body;

  if (!title || !start_date) return res.status(400).json({ error: 'Tytuł i data rozpoczęcia są wymagane' });

  const db = getDb();
  const id = uuidv4();

  db.run(`
    INSERT INTO events (id, title, description, type, start_date, end_date, location, color, all_day, commission_id, attendees, reminders, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id, title, description || '', type || 'meeting', start_date, end_date || null,
    location || '', color || '#3B82F6', all_day ? 1 : 0, commission_id || null,
    JSON.stringify(attendees || []), JSON.stringify(reminders || []), req.user.id
  ]);

  saveDatabase();

  // Notify attendees
  for (const attendeeId of (attendees || [])) {
    if (attendeeId !== req.user.id) {
      db.run(`INSERT INTO notifications (id, user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?, ?)`,
        [uuidv4(), attendeeId, 'Nowe wydarzenie', `Zaproszenie: ${title}`, 'event', `/calendar?event=${id}`]);
    }
  }
  saveDatabase();

  res.status(201).json({ id });
});

// PUT /api/events/:id
router.put('/:id', authenticate, (req, res) => {
  const { title, description, type, start_date, end_date, location, color, all_day, attendees, reminders } = req.body;
  const db = getDb();

  db.run(`
    UPDATE events SET
      title = ?, description = ?, type = ?, start_date = ?, end_date = ?,
      location = ?, color = ?, all_day = ?, attendees = ?, reminders = ?
    WHERE id = ?
  `, [
    title, description, type, start_date, end_date, location, color,
    all_day ? 1 : 0, JSON.stringify(attendees || []), JSON.stringify(reminders || []),
    req.params.id
  ]);

  saveDatabase();
  res.json({ message: 'Wydarzenie zaktualizowane' });
});

// DELETE /api/events/:id
router.delete('/:id', authenticate, (req, res) => {
  const db = getDb();
  db.run(`DELETE FROM events WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Wydarzenie usunięte' });
});

// POST /api/events/:id/attendance
router.post('/:id/attendance', authenticate, (req, res) => {
  const { status } = req.body;
  const db = getDb();
  const id = uuidv4();

  db.run(`
    INSERT INTO attendance (id, event_id, user_id, status)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(event_id, user_id) DO UPDATE SET status = excluded.status
  `, [id, req.params.id, req.user.id, status || 'present']);

  saveDatabase();
  res.json({ message: 'Obecność zaktualizowana' });
});

module.exports = router;
