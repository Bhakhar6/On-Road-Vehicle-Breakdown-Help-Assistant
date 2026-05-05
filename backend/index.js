const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH'] },
});

app.set('io', io);

// mechanicSocketMap: { userId -> socketId }
const mechanicSocketMap = {};
app.set('mechanicSocketMap', mechanicSocketMap);

app.use(cors());
app.use(express.json());

app.use('/api/auth',     require('./routes/auth'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/mechanic', require('./routes/mechanic'));

// Socket.IO
io.on('connection', (socket) => {
  socket.on('register_user', ({ userId, role }) => {
    if (role === 'mechanic' && userId) {
      mechanicSocketMap[userId] = socket.id;
      socket.join(`mechanic_${userId}`);
    }
    if (role === 'driver' && userId) {
      socket.join(`driver_${userId}`);
    }
    if (role === 'mechanic') socket.join('mechanics_room');
  });

  socket.on('join_room', (room) => socket.join(room));

  socket.on('disconnect', () => {
    for (const [uid, sid] of Object.entries(mechanicSocketMap)) {
      if (sid === socket.id) { delete mechanicSocketMap[uid]; break; }
    }
  });
});

// MongoDB connect — after connect, fix any stale non-sparse 2dsphere index
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  console.log('MongoDB connected');

  // Drop old non-sparse index on workshopLocation.geo if it exists.
  // This prevents "geo index requires coordinates" errors for drivers.
  try {
    const col = mongoose.connection.collection('users');
    const indexes = await col.indexes();
    const stale = indexes.find(
      (i) => i.key?.['workshopLocation.geo'] && !i.sparse
    );
    if (stale) {
      await col.dropIndex(stale.name);
      console.log('Dropped old non-sparse geo index — Mongoose will recreate it as sparse.');
    }
  } catch (e) {
    // Ignore — collection may not exist yet on first run
  }
}).catch((err) => console.error('MongoDB error:', err));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
