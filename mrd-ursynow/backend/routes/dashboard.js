/**
 * Dashboard Routes - Aggregated data for main dashboard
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

// GET /api/dashboard
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const userId = req.user.id;

  // Today's tasks (assigned to user, due today or overdue, not done)
  const today = new Date().toISOString().split('T')[0];
  const allTasksResult = db.exec(`SELECT * FROM tasks WHERE status != 'done'`);
  const allTasks = rowsToObjects(allTasksResult);
  const myTasks = allTasks.filter(t => {
    try {
      const assignees = JSON.parse(t.assignees || '[]');
      return assignees.includes(userId);
    } catch { return false; }
  });
  const todayTasks = myTasks.filter(t => t.due_date && t.due_date.split('T')[0] <= today);

  // Upcoming events (next 5)
  const eventsResult = db.exec(`
    SELECT * FROM events WHERE start_date >= datetime('now') ORDER BY start_date ASC LIMIT 5
  `);
  const upcomingEvents = rowsToObjects(eventsResult);

  // Recent documents
  const docsResult = db.exec(`
    SELECT d.*, u.first_name, u.last_name FROM documents d JOIN users u ON d.uploaded_by = u.id
    WHERE d.is_deleted = 0 ORDER BY d.created_at DESC LIMIT 5
  `);
  const recentDocs = rowsToObjects(docsResult);

  // Recent activity
  const activityResult = db.exec(`
    SELECT a.*, u.first_name, u.last_name, u.avatar FROM activity_log a
    JOIN users u ON a.user_id = u.id
    ORDER BY a.created_at DESC LIMIT 10
  `);
  const recentActivity = rowsToObjects(activityResult);

  // Stats
  const userCountResult = db.exec(`SELECT COUNT(*) FROM users WHERE status = 'active'`);
  const taskCountResult = db.exec(`SELECT COUNT(*) FROM tasks WHERE status != 'done'`);
  const docCountResult = db.exec(`SELECT COUNT(*) FROM documents WHERE is_deleted = 0`);
  const eventCountResult = db.exec(`SELECT COUNT(*) FROM events WHERE start_date >= datetime('now')`);

  const stats = {
    active_users: (userCountResult.length && userCountResult[0].values[0][0]) || 0,
    open_tasks: (taskCountResult.length && taskCountResult[0].values[0][0]) || 0,
    documents: (docCountResult.length && docCountResult[0].values[0][0]) || 0,
    upcoming_events: (eventCountResult.length && eventCountResult[0].values[0][0]) || 0,
  };

  // Active announcements
  const announcementsResult = db.exec(`
    SELECT a.*, u.first_name, u.last_name FROM announcements a JOIN users u ON a.created_by = u.id
    WHERE a.is_active = 1 ORDER BY a.created_at DESC LIMIT 3
  `);
  const announcements = rowsToObjects(announcementsResult);

  res.json({
    today_tasks: todayTasks.slice(0, 5),
    upcoming_events: upcomingEvents,
    recent_documents: recentDocs,
    recent_activity: recentActivity,
    stats,
    announcements
  });
});

module.exports = router;
