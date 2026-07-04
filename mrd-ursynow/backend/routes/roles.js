/**
 * Roles & Permissions API (RBAC management)
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb, saveDatabase } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = require('../config/rbac');

const rows = (result) => {
  if (!result.length || !result[0].values.length) return [];
  const cols = result[0].columns;
  return result[0].values.map(row => { const o={}; cols.forEach((c,i)=>o[c]=row[i]); return o; });
};

// GET /api/roles — list all roles
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT * FROM roles ORDER BY is_system DESC, name`);
  const roles = rows(result).map(r => {
    try { r.permissions = JSON.parse(r.permissions || '[]'); } catch { r.permissions = []; }
    return r;
  });
  res.json(roles);
});

// GET /api/roles/permissions — list all available permissions
router.get('/permissions', authenticate, requireAdmin, (req, res) => {
  res.json(PERMISSIONS);
});

// POST /api/roles — create custom role
router.post('/', authenticate, requireAdmin, (req, res) => {
  const { name, label, color, permissions } = req.body;
  if (!name || !label) return res.status(400).json({ error: 'Nazwa i etykieta są wymagane' });

  const db = getDb();
  const existing = db.exec(`SELECT id FROM roles WHERE name='${name}'`);
  if (existing.length && existing[0].values.length) return res.status(400).json({ error: 'Rola o tej nazwie już istnieje' });

  const id = uuidv4();
  db.run(`INSERT INTO roles (id,name,label,color,permissions,is_system) VALUES (?,?,?,?,?,0)`,
    [id, name.toLowerCase().replace(/\s+/g,'_'), label, color||'#64748B', JSON.stringify(permissions||[])]);
  saveDatabase();
  res.status(201).json({ id });
});

// PUT /api/roles/:id — update role permissions
router.put('/:id', authenticate, requireAdmin, (req, res) => {
  const { label, color, permissions } = req.body;
  const db = getDb();

  // Prevent editing system admin role permissions
  const roleCheck = db.exec(`SELECT name FROM roles WHERE id='${req.params.id}'`);
  if (roleCheck.length && roleCheck[0].values[0][0] === 'admin') {
    return res.status(403).json({ error: 'Nie można modyfikować roli Administrator' });
  }

  db.run(`UPDATE roles SET label=?, color=?, permissions=? WHERE id=?`,
    [label, color, JSON.stringify(permissions||[]), req.params.id]);
  saveDatabase();
  res.json({ message: 'Rola zaktualizowana' });
});

// DELETE /api/roles/:id — delete custom role
router.delete('/:id', authenticate, requireAdmin, (req, res) => {
  const db = getDb();
  const roleCheck = db.exec(`SELECT is_system FROM roles WHERE id='${req.params.id}'`);
  if (roleCheck.length && roleCheck[0].values[0][0]) {
    return res.status(403).json({ error: 'Nie można usunąć systemowej roli' });
  }
  db.run(`DELETE FROM user_roles WHERE role_id=?`, [req.params.id]);
  db.run(`DELETE FROM roles WHERE id=?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Rola usunięta' });
});

// GET /api/roles/user/:userId
router.get('/user/:userId', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`
    SELECT r.id, r.name, r.label, r.color FROM roles r
    JOIN user_roles ur ON r.id = ur.role_id
    WHERE ur.user_id = '${req.params.userId}'
  `);
  res.json(rows(result));
});

// PUT /api/roles/user/:userId — assign roles to user
router.put('/user/:userId', authenticate, requireAdmin, (req, res) => {
  const { role_ids } = req.body;
  const db = getDb();

  db.run(`DELETE FROM user_roles WHERE user_id=?`, [req.params.userId]);
  for (const roleId of (role_ids||[])) {
    db.run(`INSERT INTO user_roles (user_id,role_id,granted_by) VALUES (?,?,?)`,
      [req.params.userId, roleId, req.user.id]);
  }
  saveDatabase();
  res.json({ message: 'Role zaktualizowane' });
});

module.exports = router;
