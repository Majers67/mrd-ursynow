/**
 * MRD Ursynów Platform — Server
 * Production-ready: supports VPS, Render, Railway, Docker
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const { initDatabase } = require('./config/database');
const { seed } = require('./utils/seed');
const { setupSocket } = require('./services/socket');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.ALLOWED_ORIGIN || '*', methods: ['GET','POST'] },
  transports: ['websocket','polling']
});

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// ===== Security =====
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || '*' }));
app.set('trust proxy', 1); // for reverse proxy (nginx, Render, Railway)

app.use(rateLimit({ windowMs: 15*60*1000, max: 2000, standardHeaders: true, legacyHeaders: false }));
app.use('/api/auth/login', rateLimit({ windowMs: 15*60*1000, max: 30, message: { error: 'Zbyt wiele prób logowania' } }));

// ===== Body =====
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ===== Static =====
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Ensure upload dirs
['avatars','documents','attachments'].forEach(d => {
  const p = path.join(__dirname,'../uploads',d);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
});

// ===== API Routes =====
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/users',        require('./routes/users'));
app.use('/api/roles',        require('./routes/roles'));
app.use('/api/channels',     require('./routes/channels'));
app.use('/api/tasks',        require('./routes/tasks'));
app.use('/api/events',       require('./routes/events'));
app.use('/api/documents',    require('./routes/documents'));
app.use('/api/resolutions',  require('./routes/resolutions'));
app.use('/api/votes',        require('./routes/votes'));
app.use('/api/commissions',  require('./routes/commissions'));
app.use('/api/notes',        require('./routes/notes'));
app.use('/api/notifications',require('./routes/notifications'));
app.use('/api/search',       require('./routes/search'));
app.use('/api/dashboard',    require('./routes/dashboard'));
app.use('/api/admin',        require('./routes/admin'));

// ===== Health check (for Render/Railway) =====
app.get('/api/health', (req, res) => res.json({ status: 'ok', env: NODE_ENV, time: new Date().toISOString() }));

// ===== SPA fallback =====
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Endpoint nie istnieje' });
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ===== Error handler =====
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Błąd serwera' });
});

// ===== Socket.io =====
setupSocket(io);
app.set('io', io);

// ===== Start =====
(async () => {
  await initDatabase();
  await seed();
  server.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('🏛️  ═══════════════════════════════════════');
    console.log('🏛️   MRD Ursynów — Platforma Rady');
    console.log('🏛️  ═══════════════════════════════════════');
    console.log(`🚀  Port: ${PORT}  |  Env: ${NODE_ENV}`);
    console.log(`🌐  http://localhost:${PORT}`);
    console.log('🏛️  ═══════════════════════════════════════');
  });
})().catch(err => { console.error('Startup error:', err); process.exit(1); });

module.exports = { app, server, io };
