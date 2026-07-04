/**
 * Documents Routes
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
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

const docStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads/documents');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${uuidv4()}${path.extname(file.originalname)}`);
  }
});

const uploadDoc = multer({
  storage: docStorage,
  limits: { fileSize: 50 * 1024 * 1024 }
});

// GET /api/documents
router.get('/', authenticate, (req, res) => {
  const db = getDb();
  const { folder_id, favorite, trash, search } = req.query;

  let query = `
    SELECT d.*, u.first_name, u.last_name
    FROM documents d JOIN users u ON d.uploaded_by = u.id
    WHERE 1=1
  `;

  if (trash === 'true') {
    query += ` AND d.is_deleted = 1`;
  } else {
    query += ` AND d.is_deleted = 0`;
  }

  if (folder_id) query += ` AND d.folder_id = '${folder_id}'`;
  else if (!search) query += ` AND d.folder_id IS NULL`;

  if (favorite === 'true') query += ` AND d.is_favorite = 1`;
  if (search) query += ` AND d.title LIKE '%${search}%'`;

  query += ` ORDER BY d.created_at DESC`;

  const result = db.exec(query);
  const docs = rowsToObjects(result);

  for (const d of docs) {
    try { d.tags = JSON.parse(d.tags || '[]'); } catch { d.tags = []; }
  }

  res.json(docs);
});

// GET /api/documents/folders
router.get('/folders', authenticate, (req, res) => {
  const db = getDb();
  const { parent_id } = req.query;

  let query = `SELECT * FROM folders WHERE 1=1`;
  if (parent_id) query += ` AND parent_id = '${parent_id}'`;
  else query += ` AND parent_id IS NULL`;

  const result = db.exec(query);
  res.json(rowsToObjects(result));
});

// POST /api/documents/folders
router.post('/folders', authenticate, (req, res) => {
  const { name, parent_id, commission_id } = req.body;
  if (!name) return res.status(400).json({ error: 'Nazwa folderu jest wymagana' });

  const db = getDb();
  const id = uuidv4();

  db.run(`INSERT INTO folders (id, name, parent_id, commission_id, created_by) VALUES (?, ?, ?, ?, ?)`,
    [id, name, parent_id || null, commission_id || null, req.user.id]);

  saveDatabase();
  res.status(201).json({ id });
});

// POST /api/documents/upload
router.post('/upload', authenticate, uploadDoc.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Brak pliku' });

  const { title, folder_id, commission_id, tags } = req.body;
  const db = getDb();
  const id = uuidv4();

  db.run(`
    INSERT INTO documents (id, title, file_path, file_name, file_size, mime_type, folder_id, commission_id, tags, uploaded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id, title || req.file.originalname, `/uploads/documents/${req.file.filename}`,
    req.file.originalname, req.file.size, req.file.mimetype,
    folder_id || null, commission_id || null, tags || '[]', req.user.id
  ]);

  saveDatabase();
  res.status(201).json({ id, file_path: `/uploads/documents/${req.file.filename}` });
});

// PUT /api/documents/:id
router.put('/:id', authenticate, (req, res) => {
  const { title, tags, folder_id } = req.body;
  const db = getDb();

  const fields = [];
  const values = [];
  if (title !== undefined) { fields.push('title = ?'); values.push(title); }
  if (tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(tags)); }
  if (folder_id !== undefined) { fields.push('folder_id = ?'); values.push(folder_id); }

  fields.push('updated_at = CURRENT_TIMESTAMP');
  values.push(req.params.id);

  db.run(`UPDATE documents SET ${fields.join(', ')} WHERE id = ?`, values);
  saveDatabase();

  res.json({ message: 'Dokument zaktualizowany' });
});

// PUT /api/documents/:id/favorite
router.put('/:id/favorite', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT is_favorite FROM documents WHERE id = '${req.params.id}'`);
  if (!result.length) return res.status(404).json({ error: 'Nie znaleziono' });

  const current = result[0].values[0][0];
  db.run(`UPDATE documents SET is_favorite = ? WHERE id = ?`, [current ? 0 : 1, req.params.id]);
  saveDatabase();

  res.json({ is_favorite: !current });
});

// DELETE /api/documents/:id (move to trash)
router.delete('/:id', authenticate, (req, res) => {
  const db = getDb();
  db.run(`UPDATE documents SET is_deleted = 1 WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Dokument przeniesiony do kosza' });
});

// PUT /api/documents/:id/restore
router.put('/:id/restore', authenticate, (req, res) => {
  const db = getDb();
  db.run(`UPDATE documents SET is_deleted = 0 WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Dokument przywrócony' });
});

// DELETE /api/documents/:id/permanent
router.delete('/:id/permanent', authenticate, (req, res) => {
  const db = getDb();
  const result = db.exec(`SELECT file_path FROM documents WHERE id = '${req.params.id}'`);

  if (result.length && result[0].values.length) {
    const filePath = path.join(__dirname, '../..', result[0].values[0][0]);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }

  db.run(`DELETE FROM documents WHERE id = ?`, [req.params.id]);
  saveDatabase();
  res.json({ message: 'Dokument usunięty na stałe' });
});

module.exports = router;
