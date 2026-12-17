const path = require('path');
const { randomUUID } = require('crypto');
const express = require('express');
const { ExpressPeerServer } = require('peer');

const PORT = process.env.PORT || 5000;
const MAX_MESSAGE_LENGTH = 500;
const MAX_NAME_LENGTH = 40;
const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const app = express();
const server = require('http').Server(app);
const io = require('socket.io')(server);
const peerServer = ExpressPeerServer(server, { debug: false });

// Salas em memória: roomId -> Map<socketId, { userId, name }>
// As salas são efêmeras: somem quando o último participante sai.
const rooms = new Map();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use('/peerjs', peerServer);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', rooms: rooms.size });
});

app.get('/', (req, res) => {
  res.redirect(`/${randomUUID()}`);
});

app.get('/:room', (req, res) => {
  const { room } = req.params;
  if (!ROOM_ID_PATTERN.test(room)) {
    return res.status(404).send('Sala não encontrada.');
  }
  return res.render('rooms', { roomId: room });
});

app.use((req, res) => {
  res.status(404).send('Página não encontrada.');
});

function participantsOf(roomId) {
  const room = rooms.get(roomId);
  return room ? [...room.values()] : [];
}

function emitParticipants(roomId) {
  io.to(roomId).emit('participants', participantsOf(roomId));
}

function cleanName(name) {
  if (typeof name !== 'string') return 'Convidado';
  const cleaned = name.trim().slice(0, MAX_NAME_LENGTH);
  return cleaned || 'Convidado';
}

io.on('connection', (socket) => {
  socket.on('join-room', (roomId, userId, name) => {
    if (typeof roomId !== 'string' || !ROOM_ID_PATTERN.test(roomId)) return;
    if (typeof userId !== 'string' || !userId || userId.length > 128) return;
    if (socket.data.roomId) return; // um socket entra em uma sala só

    const displayName = cleanName(name);
    socket.data.roomId = roomId;
    socket.data.userId = userId;
    socket.data.name = displayName;

    if (!rooms.has(roomId)) rooms.set(roomId, new Map());
    rooms.get(roomId).set(socket.id, { userId, name: displayName });

    socket.join(roomId);
    // Avisa só quem já está na sala (quem chama o novato são os veteranos).
    socket.to(roomId).emit('user-connected', { userId, name: displayName });
    emitParticipants(roomId);
  });

  socket.on('message', (payload) => {
    const { roomId, name } = socket.data;
    if (!roomId) return;

    const rawText = typeof payload === 'string' ? payload : payload && payload.text;
    if (typeof rawText !== 'string') return;

    const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text) return;

    io.to(roomId).emit('createMessage', {
      name,
      text,
      time: new Date().toISOString(),
    });
  });

  socket.on('disconnect', () => {
    const { roomId, userId } = socket.data;
    if (!roomId) return;

    const room = rooms.get(roomId);
    if (room) {
      room.delete(socket.id);
      if (room.size === 0) rooms.delete(roomId);
    }

    socket.to(roomId).emit('user-disconnected', userId);
    emitParticipants(roomId);
  });
});

server.listen(PORT, () => {
  console.log(`Teams Clone rodando em http://localhost:${PORT}`);
});
