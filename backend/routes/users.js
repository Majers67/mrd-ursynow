/**
 * Users Routes
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');

const rows = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => { const o={}; cols.forEach((c,i)=>o[c]=row[i]); return o; });
};

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => { const d = path.join(__dirname,'../../uploads/avatars'); if(!fs.existsSync(d)) fs.mkdirSync(d,{recursive:true}); cb(null,d); },
  filename: (req, file, cb) => cb(null, `${req.user.id}-${Date.now()}${path.extname(file.originalname)}`)
});
const uploadAvatar = multer({ storage: avatarStorage, limits:{fileSize:5*1024*1024}, fileFilter:(req,file,cb)=>{ if(file.mimetype.startsWith('image/')) cb(null,true); else cb(new Error('Tylko obrazy')); } });

// GET /api/users
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT id,email,username,first_name,last_name,role,avatar,phone,position,term,bio,status,last_seen,created_at FROM users WHERE status!='deleted' ORDER BY last_name,first_name`);
  const users = rows(result);
  for (const u of users) {
    const cr = db.exec(`SELECT c.id,c.name,c.color,c.icon,uc.role as member_role FROM commissions c JOIN user_commissions uc ON c.id=uc.commission_id WHERE uc.user_id='${u.id}'`);
    u.commissions = rows(cr);
  }
  res.json(users);
});

// GET /api/users/:id
router.get('/:id', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT id,email,username,first_name,last_name,role,avatar,phone,position,term,bio,achievements,status,last_seen,created_at FROM users WHERE id='${req.params.id}'`);
  if (!result.length || !result[0].values.length) return res.status(404).json({ error: 'Nie znaleziono' });
  const user = rows(result)[0];
  try { user.achievements = JSON.parse(user.achievements||'[]'); } catch { user.achievements=[]; }
  const cr = db.exec(`SELECT c.id,c.name,c.color,c.icon,uc.role as member_role FROM commissions c JOIN user_commissions uc ON c.id=uc.commission_id WHERE uc.user_id='${user.id}'`);
  user.commissions = rows(cr);
  const rr = db.exec(`SELECT r.id,r.name,r.label,r.color FROM roles r JOIN user_roles ur ON r.id=ur.role_id WHERE ur.user_id='${user.id}'`);
  user.roles = rows(rr);
  const ar = db.exec(`SELECT action,details,created_at FROM activity_log WHERE user_id='${user.id}' ORDER BY created_at DESC LIMIT 20`);
  user.activity = rows(ar);
  res.json(user);
});

// POST /api/users
router.post('/', authenticate, requireAdmin, (req, res) => {
  const { email, username, password, first_name, last_name, role, position, term, phone, bio } = req.body;
  if (!email||!password||!first_name||!last_name) return res.status(400).json({ error: 'Wymagane pola: email, hasło, imię, nazwisko' });
  if (password.length < 8) return res.status(400).json({ error: 'Hasło min. 8 znaków' });

  const db = getDb();
  const exist = db.exec(`SELECT id FROM users WHERE email='${email.toLowerCase()}'`);
  if (exist.length && exist[0].values.length) return res.status(400).json({ error: 'Email już istnieje' });

  const id = uuidv4();
  const hash = bcrypt.hashSync(password, 10);
  db.run(`INSERT INTO users (id,email,username,password,first_name,last_name,role,position,term,phone,bio) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [id, email.toLowerCase(), username||null, hash, first_name, last_name, role||'radny', position||'', term||'', phone||'', bio||'']);

  // Assign default role
  const roleResult = db.exec(`SELECT id FROM roles WHERE name='${role||'radny'}'`);
  if (roleResult.length && roleResult[0].values.length) {
    db.run(`INSERT INTO user_roles (user_id,role_id,granted_by) VALUES (?,?,?)`, [id, roleResult[0].values[0][0], req.user.id]);
  }

  db.run(`INSERT INTO notifications (id,user_id,title,message,type) VALUES (?,?,?,?,?)`,
    [uuidv4(), id, 'Witaj!', 'Twoje konto zostało utworzone. Zaloguj się i zapoznaj z platformą.', 'info']);
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'create_user', `Utworzono konto dla ${first_name} ${last_name}`]);
  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/users/:id
router.put('/:id', authenticate, requireAdmin, (req, res) => {
  const { first_name, last_name, email, username, role, position, term, phone, bio, status } = req.body;
  const db = getDb();
  db.run(`UPDATE users SET first_name=?,last_name=?,email=?,username=?,role=?,position=?,term=?,phone=?,bio=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
    [first_name, last_name, email, username||null, role, position, term, phone, bio, status||'active', req.params.id]);

  // Sync role in user_roles
  if (role) {
    const roleResult = db.exec(`SELECT id FROM roles WHERE name='${role}'`);
    if (roleResult.length && roleResult[0].values.length) {
      db.run(`INSERT OR IGNORE INTO user_roles (user_id,role_id,granted_by) VALUES (?,?,?)`,
        [req.params.id, roleResult[0].values[0][0], req.user.id]);
    }
  }

  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'update_user', `Zaktualizowano profil użytkownika ${req.params.id}`]);
  saveDatabase();
  res.json({ message: 'Zaktualizowano' });
});

// DELETE /api/users/:id
router.delete('/:id', authenticate, requireAdmin, (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'Nie możesz usunąć własnego konta' });
  const db = getDb();
  db.run(`UPDATE users SET status='deleted',updated_at=CURRENT_TIMESTAMP WHERE id=?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Konto usunięte' });
});

// POST /api/users/avatar
router.post('/avatar', authenticate, uploadAvatar.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Brak pliku' });
  const db = getDb();
  const avatarPath = `/uploads/avatars/${req.file.filename}`;
  db.run(`UPDATE users SET avatar=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`, [avatarPath, req.user.id]);
  saveDatabase();
  res.json({ avatar: avatarPath });
});

// PUT /api/users/:id/commissions
router.put('/:id/commissions', authenticate, requireAdmin, (req, res) => {
  const { commissions } = req.body;
  const db = getDb();
  db.run(`DELETE FROM user_commissions WHERE user_id=?`, [req.params.id]);
  for (const c of (commissions||[])) {
    db.run(`INSERT INTO user_commissions (user_id,commission_id,role) VALUES (?,?,?)`, [req.params.id, c.id, c.role||'member']);
  }
  saveDatabase();
  res.json({ message: 'Komisje zaktualizowane' });
});

module.exports = router;
