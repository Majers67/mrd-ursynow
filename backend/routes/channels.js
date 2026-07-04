/**
 * Channels & Messages Routes — with visibility control
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const rows = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => { const o={}; cols.forEach((c,i)=>o[c]=row[i]); return o; });
};

// Check if user can access a channel
const canAccessChannel = (channel, user, userCommissions) => {
  if (user.role === 'admin') return true;
  if (channel.type === 'public' || channel.type === 'announce') return true;

  // Private channel: check allowed_roles
  if (channel.type === 'private') {
    let allowedRoles = [];
    try { allowedRoles = JSON.parse(channel.allowed_roles || '[]'); } catch {}
    let allowedUsers = [];
    try { allowedUsers = JSON.parse(channel.allowed_users || '[]'); } catch {}
    return allowedRoles.includes(user.role) || allowedUsers.includes(user.id);
  }

  // Commission channel: check membership
  if (channel.type === 'commission' && channel.commission_id) {
    return userCommissions.includes(channel.commission_id);
  }

  return true;
};

// GET /api/channels
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM channels ORDER BY type, name`);
  const all = rows(result);

  // Get user's commission IDs
  const commResult = db.exec(`SELECT commission_id FROM user_commissions WHERE user_id='${req.user.id}'`);
  const userCommissions = commResult.length ? commResult[0].values.map(r=>r[0]) : [];

  const visible = all.filter(ch => canAccessChannel(ch, req.user, userCommissions));
  res.json(visible);
});

// POST /api/channels
router.post('/', authenticate, (req, res) => {
  if (req.user.role !== 'admin' && !req.user.permissions?.includes('chat.manage_channels')) {
    return res.status(403).json({ error: 'Brak uprawnień' });
  }
  const { name, description, type, icon, commission_id, allowed_roles, allowed_users } = req.body;
  if (!name) return res.status(400).json({ error: 'Nazwa kanału jest wymagana' });

  const db = getDb();
  const id = uuidv4();
  db.run(`INSERT INTO channels (id,name,description,type,icon,commission_id,allowed_roles,allowed_users,created_by) VALUES (?,?,?,?,?,?,?,?,?)`,
    [id, name.toLowerCase().replace(/\s+/g,'-'), description||'', type||'public', icon||'💬',
     commission_id||null, JSON.stringify(allowed_roles||[]), JSON.stringify(allowed_users||[]), req.user.id]);
  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/channels/:id
router.put('/:id', authenticate, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Brak uprawnień' });
  const { name, description, type, icon, allowed_roles, allowed_users } = req.body;
  const db = getDb();
  db.run(`UPDATE channels SET name=?,description=?,type=?,icon=?,allowed_roles=?,allowed_users=? WHERE id=?`,
    [name, description, type, icon, JSON.stringify(allowed_roles||[]), JSON.stringify(allowed_users||[]), req.params.id]);
  saveDatabase();
  res.json({ message: 'Kanał zaktualizowany' });
});

// DELETE /api/channels/:id
router.delete('/:id', authenticate, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Brak uprawnień' });
  const db = getDb();
  db.run(`DELETE FROM channels WHERE id=?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Kanał usunięty' });
});

// GET /api/channels/:id/messages
router.get('/:id/messages', authenticate, (req, res) => {
  const db = getDb();
  const { before, limit = 50 } = req.query;
  let query = `SELECT m.*,u.first_name,u.last_name,u.avatar,u.role as user_role
    FROM messages m JOIN users u ON m.user_id=u.id
    WHERE m.channel_id='${req.params.id}' AND m.is_deleted=0`;
  if (before) query += ` AND m.created_at<'${before}'`;
  query += ` ORDER BY m.created_at DESC LIMIT ${parseInt(limit)||50}`;

  const msgs = rows(db.exec(query));
  msgs.forEach(m => {
    try { m.attachments = JSON.parse(m.attachments||'[]'); } catch { m.attachments=[]; }
    try { m.reactions = JSON.parse(m.reactions||'{}'); } catch { m.reactions={}; }
  });
  res.json(msgs.reverse());
});

// POST /api/channels/:id/messages
router.post('/:id/messages', authenticate, (req, res) => {
  const { content, reply_to, attachments } = req.body;
  if (!content && !(attachments?.length)) return res.status(400).json({ error: 'Treść lub załącznik wymagany' });

  const db = getDb();
  const id = uuidv4();
  db.run(`INSERT INTO messages (id,channel_id,user_id,content,reply_to,attachments) VALUES (?,?,?,?,?,?)`,
    [id, req.params.id, req.user.id, content||'', reply_to||null, JSON.stringify(attachments||[])]);

  const result = db.exec(`SELECT m.*,u.first_name,u.last_name,u.avatar,u.role as user_role FROM messages m JOIN users u ON m.user_id=u.id WHERE m.id='${id}'`);
  saveDatabase();

  const msg = rows(result)[0] || { id };
  if (msg.attachments) try { msg.attachments = JSON.parse(msg.attachments); } catch { msg.attachments=[]; }
  if (msg.reactions) try { msg.reactions = JSON.parse(msg.reactions); } catch { msg.reactions={}; }

  // Log activity
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'message', `Wysłano wiadomość w kanale`]);
  saveDatabase();

  res.status(201).json(msg);
});

// PUT /api/channels/messages/:msgId
router.put('/messages/:msgId', authenticate, (req, res) => {
  const { content } = req.body;
  const db = getDb();
  const msgCheck = db.exec(`SELECT user_id FROM messages WHERE id='${req.params.msgId}'`);
  if (!msgCheck.length || !msgCheck[0].values.length) return res.status(404).json({ error: 'Nie znaleziono' });
  const ownerId = msgCheck[0].values[0][0];
  if (ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Brak uprawnień' });
  db.run(`UPDATE messages SET content=?,is_edited=1,updated_at=CURRENT_TIMESTAMP WHERE id=?`, [content, req.params.msgId]);
  saveDatabase();
  res.json({ message: 'Zaktualizowano' });
});

// DELETE /api/channels/messages/:msgId
router.delete('/messages/:msgId', authenticate, (req, res) => {
  const db = getDb();
  const msgCheck = db.exec(`SELECT user_id FROM messages WHERE id='${req.params.msgId}'`);
  if (!msgCheck.length || !msgCheck[0].values.length) return res.status(404).json({ error: 'Nie znaleziono' });
  const ownerId = msgCheck[0].values[0][0];
  if (ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Brak uprawnień' });
  db.run(`UPDATE messages SET is_deleted=1,updated_at=CURRENT_TIMESTAMP WHERE id=?`, [req.params.msgId]);
  saveDatabase();
  res.json({ message: 'Usunięto' });
});

// POST /api/channels/messages/:msgId/react
router.post('/messages/:msgId/react', authenticate, (req, res) => {
  const { emoji } = req.body;
  const db = getDb();
  const msgResult = db.exec(`SELECT reactions FROM messages WHERE id='${req.params.msgId}'`);
  if (!msgResult.length || !msgResult[0].values.length) return res.status(404).json({ error: 'Nie znaleziono' });
  let reactions = {};
  try { reactions = JSON.parse(msgResult[0].values[0][0]||'{}'); } catch {}
  if (!reactions[emoji]) reactions[emoji] = [];
  const idx = reactions[emoji].indexOf(req.user.id);
  if (idx > -1) { reactions[emoji].splice(idx,1); if (!reactions[emoji].length) delete reactions[emoji]; }
  else reactions[emoji].push(req.user.id);
  db.run(`UPDATE messages SET reactions=? WHERE id=?`, [JSON.stringify(reactions), req.params.msgId]);
  saveDatabase();
  res.json({ reactions });
});

// PUT /api/channels/messages/:msgId/pin
router.put('/messages/:msgId/pin', authenticate, (req, res) => {
  const db = getDb();
  const r = db.exec(`SELECT is_pinned FROM messages WHERE id='${req.params.msgId}'`);
  if (!r.length) return res.status(404).json({ error: 'Nie znaleziono' });
  const current = r[0].values[0][0];
  db.run(`UPDATE messages SET is_pinned=? WHERE id=?`, [current?0:1, req.params.msgId]);
  saveDatabase();
  res.json({ is_pinned: !current });
});

module.exports = router;
