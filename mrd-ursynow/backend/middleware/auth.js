/**
 * Authentication & Authorization Middleware
 */

const jwt = require('jsonwebtoken');
const { getDb } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'mrd-ursynow-secret-2024-change-in-production';

const authenticate = (req, res, next) => {
  const token = (req.headers.authorization || '').split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Brak tokenu autoryzacji' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDb();
    const result = db.exec(`SELECT id,email,username,first_name,last_name,role,avatar,position,status FROM users WHERE id='${decoded.userId}' AND status='active'`);
    if (!result.length || !result[0].values.length) return res.status(401).json({ error: 'Konto nieaktywne lub nie istnieje' });

    const cols = result[0].columns;
    const user = {};
    cols.forEach((c,i) => user[c] = result[0].values[0][i]);

    // Load effective permissions from all assigned roles
    const rolesResult = db.exec(`
      SELECT r.permissions FROM roles r
      JOIN user_roles ur ON r.id = ur.role_id
      WHERE ur.user_id = '${user.id}'
    `);

    let permissions = new Set();
    if (rolesResult.length && rolesResult[0].values.length) {
      rolesResult[0].values.forEach(row => {
        try {
          const perms = JSON.parse(row[0] || '[]');
          perms.forEach(p => permissions.add(p));
        } catch {}
      });
    }

    // Also load from default role (legacy)
    user.permissions = [...permissions];
    req.user = user;
    next();
  } catch(err) {
    return res.status(401).json({ error: 'Nieprawidłowy lub wygasły token' });
  }
};

const requirePermission = (permission) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Nie zalogowany' });
  if (req.user.role === 'admin') return next(); // admin bypasses all
  if (!req.user.permissions.includes(permission)) {
    return res.status(403).json({ error: `Brak uprawnienia: ${permission}` });
  }
  next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Nie zalogowany' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Brak uprawnień' });
  next();
};

const requireAdmin = requireRole('admin');
const requirePrezydium = (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Nie zalogowany' });
  const prezydiumRoles = ['admin','przewodniczacy','wiceprzewodniczacy','sekretarz','prezydium'];
  if (!prezydiumRoles.includes(req.user.role)) return res.status(403).json({ error: 'Tylko prezydium' });
  next();
};

module.exports = { authenticate, requirePermission, requireRole, requireAdmin, requirePrezydium, JWT_SECRET };
