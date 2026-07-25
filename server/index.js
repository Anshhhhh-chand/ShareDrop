const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new Map();

io.on('connection', (socket) => {
  console.log(`[+] Socket connected: ${socket.id}`);

  socket.on('join-room', (roomId, callback) => {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Set());
    }

    const room = rooms.get(roomId);

    if (room.size >= 2) {
      return callback({ error: 'Room is full (max 2 peers)' });
    }

    room.add(socket.id);
    socket.join(roomId);
    socket.data.roomId = roomId;

    const peers = [...room].filter((id) => id !== socket.id);
    console.log(`[room:${roomId}] ${socket.id} joined (${room.size}/2 peers)`);

    callback({ success: true, peers });

    peers.forEach((peerId) => {
      io.to(peerId).emit('peer-joined', socket.id);
    });
  });

  socket.on('offer', ({ to, offer }) => {
    io.to(to).emit('offer', { from: socket.id, offer });
  });

  socket.on('answer', ({ to, answer }) => {
    io.to(to).emit('answer', { from: socket.id, answer });
  });

  socket.on('ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('ice-candidate', { from: socket.id, candidate });
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    if (roomId && rooms.has(roomId)) {
      const room = rooms.get(roomId);
      room.delete(socket.id);
      if (room.size === 0) {
        rooms.delete(roomId);
      } else {
        room.forEach((peerId) => {
          io.to(peerId).emit('peer-left', socket.id);
        });
      }
    }
    console.log(`[-] Socket disconnected: ${socket.id}`);
  });
});

app.get('/health', (_, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`🚀 Signaling server running on http://localhost:${PORT}`);
});
