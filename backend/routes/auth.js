/**
 * Auth Routes — login by email OR username
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const rows = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => { const o={}; cols.forEach((c,i)=>o[c]=row[i]); return o; });
};

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { login, email, password } = req.body;
  const identifier = (login || email || '').toLowerCase().trim();
  if (!identifier || !password) return res.status(400).json({ error: 'Login i hasło są wymagane' });

  const db = getDb();
  // Support login by email OR username
  const result = db.exec(`SELECT * FROM users WHERE (email='${identifier}' OR username='${identifier}') AND status='active'`);
  if (!result.length || !result[0].values.length) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });

  const user = rows(result)[0];
  if (!bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });

  db.run(`UPDATE users SET last_seen=CURRENT_TIMESTAMP WHERE id='${user.id}'`);
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), user.id, 'login', 'Zalogowano do systemu']);
  saveDatabase();

  delete user.password;
  res.json({ token, user });
});

// POST /api/auth/logout
router.post('/logout', authenticate, (req, res) => {
  const db = getDb();
  db.run(`UPDATE users SET last_seen=CURRENT_TIMESTAMP WHERE id='${req.user.id}'`);
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'logout', 'Wylogowano z systemu']);
  saveDatabase();
  res.json({ message: 'Wylogowano' });
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT id,email,username,first_name,last_name,role,avatar,phone,position,term,bio,achievements,status,last_seen,created_at FROM users WHERE id='${req.user.id}'`);
  if (!result.length) return res.status(404).json({ error: 'Nie znaleziono' });

  const user = rows(result)[0];
  try { user.achievements = JSON.parse(user.achievements||'[]'); } catch { user.achievements=[]; }

  // commissions
  const commResult = db.exec(`SELECT c.id,c.name,c.color,c.icon,uc.role as member_role FROM commissions c JOIN user_commissions uc ON c.id=uc.commission_id WHERE uc.user_id='${user.id}'`);
  user.commissions = rows(commResult);

  // permissions from roles
  user.permissions = req.user.permissions || [];

  // assigned roles
  const rolesResult = db.exec(`SELECT r.id,r.name,r.label,r.color FROM roles r JOIN user_roles ur ON r.id=ur.role_id WHERE ur.user_id='${user.id}'`);
  user.roles = rows(rolesResult);

  res.json(user);
});

// PUT /api/auth/profile
router.put('/profile', authenticate, (req, res) => {
  const { first_name, last_name, phone, bio, position } = req.body;
  const db = getDb();
  db.run(`UPDATE users SET first_name=?,last_name=?,phone=?,bio=?,position=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
    [first_name, last_name, phone, bio, position, req.user.id]);
  saveDatabase();
  res.json({ message: 'Profil zaktualizowany' });
});

// PUT /api/auth/password
router.put('/password', authenticate, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!new_password || new_password.length < 8) return res.status(400).json({ error: 'Hasło musi mieć minimum 8 znaków' });
  const db = getDb();
  const result = db.exec(`SELECT password FROM users WHERE id='${req.user.id}'`);
  if (!result.length) return res.status(404).json({ error: 'Nie znaleziono' });
  if (!bcrypt.compareSync(current_password, result[0].values[0][0])) return res.status(400).json({ error: 'Nieprawidłowe aktualne hasło' });
  const hash = bcrypt.hashSync(new_password, 10);
  db.run(`UPDATE users SET password=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`, [hash, req.user.id]);
  saveDatabase();
  res.json({ message: 'Hasło zmienione' });
});

// POST /api/auth/reset-password (admin only — sends new temp password)
router.post('/reset-password', authenticate, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Tylko admin' });
  const { user_id, new_password } = req.body;
  if (!new_password || new_password.length < 8) return res.status(400).json({ error: 'Hasło min. 8 znaków' });
  const db = getDb();
  const hash = bcrypt.hashSync(new_password, 10);
  db.run(`UPDATE users SET password=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`, [hash, user_id]);
  db.run(`INSERT INTO activity_log (id,user_id,action,details) VALUES (?,?,?,?)`,
    [uuidv4(), req.user.id, 'reset_password', `Reset hasła dla użytkownika ${user_id}`]);
  saveDatabase();
  res.json({ message: 'Hasło zresetowane' });
});

module.exports = router;
