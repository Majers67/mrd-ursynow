/**
 * Voting Routes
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

// GET /api/votes
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { status } = req.query;

  let query = `SELECT v.*, u.first_name, u.last_name FROM votes v JOIN users u ON v.created_by = u.id WHERE 1=1`;
  if (status) query += ` AND v.status = '${status}'`;
  query += ` ORDER BY v.created_at DESC`;

  const result = db.exec(query);
  const votes = rowsToObjects(result);

  for (const v of votes) {
    try { v.options = JSON.parse(v.options || '[]'); } catch { v.options = []; }

    // Count responses
    const countResult = db.exec(`SELECT choice, COUNT(*) as cnt FROM vote_responses WHERE vote_id = '${v.id}' GROUP BY choice`);
    v.results = {};
    if (countResult.length && countResult[0].values.length) {
      for (const row of countResult[0].values) {
        v.results[row[0]] = row[1];
      }
    }

    const totalResult = db.exec(`SELECT COUNT(*) FROM vote_responses WHERE vote_id = '${v.id}'`);
    v.total_votes = (totalResult.length && totalResult[0].values[0][0]) || 0;

    // Has current user voted
    const userVoteResult = db.exec(`SELECT choice FROM vote_responses WHERE vote_id = '${v.id}' AND user_id = '${req.user.id}'`);
    v.user_voted = userVoteResult.length && userVoteResult[0].values.length ? userVoteResult[0].values[0][0] : null;
  }

  res.json(votes);
});

// GET /api/votes/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT v.*, u.first_name, u.last_name FROM votes v JOIN users u ON v.created_by = u.id WHERE v.id = '${req.params.id}'`);
  const votes = rowsToObjects(result);
  if (!votes.length) return res.status(404).json({ error: 'Głosowanie nie znalezione' });

  const vote = votes[0];
  try { vote.options = JSON.parse(vote.options || '[]'); } catch { vote.options = []; }

  const countResult = db.exec(`SELECT choice, COUNT(*) as cnt FROM vote_responses WHERE vote_id = '${vote.id}' GROUP BY choice`);
  vote.results = {};
  if (countResult.length && countResult[0].values.length) {
    for (const row of countResult[0].values) vote.results[row[0]] = row[1];
  }

  if (vote.type === 'jawne') {
    const respResult = db.exec(`
      SELECT vr.choice, u.id, u.first_name, u.last_name, u.avatar
      FROM vote_responses vr JOIN users u ON vr.user_id = u.id
      WHERE vr.vote_id = '${vote.id}'
    `);
    vote.responses = rowsToObjects(respResult);
  }

  const userVoteResult = db.exec(`SELECT choice FROM vote_responses WHERE vote_id = '${vote.id}' AND user_id = '${req.user.id}'`);
  vote.user_voted = userVoteResult.length && userVoteResult[0].values.length ? userVoteResult[0].values[0][0] : null;

  res.json(vote);
});

// POST /api/votes
router.post('/', authenticate, requirePrezydium, (req, res) => {
  const { title, description, type, options, resolution_id, commission_id, end_date } = req.body;
  if (!title) return res.status(400).json({ error: 'Tytuł głosowania jest wymagany' });

  const db = getDb();
  const id = uuidv4();

  db.run(`
    INSERT INTO votes (id, title, description, type, options, resolution_id, commission_id, end_date, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id, title, description || '', type || 'jawne',
    JSON.stringify(options || ['Tak', 'Nie', 'Wstrzymuję się']),
    resolution_id || null, commission_id || null, end_date || null, req.user.id
  ]);

  saveDatabase();
  res.status(201).json({ id });
});

// POST /api/votes/:id/vote
router.post('/:id/vote', authenticate, (req, res) => {
  const { choice } = req.body;
  if (!choice) return res.status(400).json({ error: 'Wybór jest wymagany' });

  const db = getDb();
  const id = uuidv4();

  // Check if vote still open
  const voteResult = db.exec(`SELECT status FROM votes WHERE id = '${req.params.id}'`);
  if (!voteResult.length) return res.status(404).json({ error: 'Głosowanie nie znalezione' });
  if (voteResult[0].values[0][0] !== 'open') return res.status(400).json({ error: 'Głosowanie jest zamknięte' });

  try {
    db.run(`
      INSERT INTO vote_responses (id, vote_id, user_id, choice)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(vote_id, user_id) DO UPDATE SET choice = excluded.choice, voted_at = CURRENT_TIMESTAMP
    `, [id, req.params.id, req.user.id, choice]);

    saveDatabase();
    res.json({ message: 'Głos oddany' });
  } catch (err) {
    res.status(400).json({ error: 'Błąd podczas głosowania' });
  }
});

// PUT /api/votes/:id/close
router.put('/:id/close', authenticate, requirePrezydium, (req, res) => {
  const db = getDb();
  db.run(`UPDATE votes SET status = 'closed' WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Głosowanie zamknięte' });
});

module.exports = router;
