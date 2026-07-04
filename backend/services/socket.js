/**
 * Socket.io Real-time Handler
 */

const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const { getDb } = require('../config/database');

const onlineUsers = new Map(); // userId -> socketId

const setupSocket = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Brak autoryzacji'));

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.userId = decoded.userId;
      next();
    } catch (err) {
      next(new Error('Nieprawidłowy token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    onlineUsers.set(userId, socket.id);

    // Broadcast user online status
    io.emit('user:online', { userId });

    // Join personal room for notifications
    socket.join(`user:${userId}`);

    // Join channel rooms
    socket.on('channel:join', (channelId) => {
      socket.join(`channel:${channelId}`);
    });

    socket.on('channel:leave', (channelId) => {
      socket.leave(`channel:${channelId}`);
    });

    // Typing indicators
    socket.on('typing:start', ({ channelId }) => {
      socket.to(`channel:${channelId}`).emit('typing:start', { userId, channelId });
    });

    socket.on('typing:stop', ({ channelId }) => {
      socket.to(`channel:${channelId}`).emit('typing:stop', { userId, channelId });
    });

    // New message broadcast
    socket.on('message:new', (data) => {
      io.to(`channel:${data.channel_id}`).emit('message:new', data);
    });

    socket.on('message:edit', (data) => {
      io.to(`channel:${data.channel_id}`).emit('message:edit', data);
    });

    socket.on('message:delete', (data) => {
      io.to(`channel:${data.channel_id}`).emit('message:delete', data);
    });

    socket.on('message:react', (data) => {
      io.to(`channel:${data.channel_id}`).emit('message:react', data);
    });

    // Task board updates
    socket.on('task:update', (data) => {
      io.emit('task:update', data);
    });

    socket.on('task:move', (data) => {
      io.emit('task:move', data);
    });

    // Disconnect
    socket.on('disconnect', () => {
      onlineUsers.delete(userId);
      io.emit('user:offline', { userId });

      const db = getDb();
      db.run(`UPDATE users SET last_seen = CURRENT_TIMESTAMP WHERE id = '${userId}'`);
    });
  });
};

const sendNotificationToUser = (io, userId, notification) => {
  io.to(`user:${userId}`).emit('notification:new', notification);
};

const isUserOnline = (userId) => onlineUsers.has(userId);
const getOnlineUsers = () => Array.from(onlineUsers.keys());

module.exports = { setupSocket, sendNotificationToUser, isUserOnline, getOnlineUsers };
