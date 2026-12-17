'use strict';

// ---------- Nome de exibição ----------
function getDisplayName() {
  const saved = localStorage.getItem('teams-clone-name');
  if (saved && saved.trim()) return saved.trim().slice(0, 40);

  const typed = window.prompt('Como você quer aparecer na reunião?', '');
  const name = (typed && typed.trim().slice(0, 40)) ||
    `Convidado-${Math.floor(1000 + Math.random() * 9000)}`;
  localStorage.setItem('teams-clone-name', name);
  return name;
}

const myName = getDisplayName();

// ---------- Elementos ----------
const videoGrid = document.getElementById('video-grid');
const statusEl = document.getElementById('status');
const messagesEl = document.getElementById('messages');
const messageForm = document.getElementById('message-form');
const chatInput = document.getElementById('chat-message');
const participantsList = document.getElementById('participants-list');
const participantsBadge = document.getElementById('participants-badge');
const participantCount = document.getElementById('participant-count');
const sidebar = document.getElementById('sidebar');
const muteButton = document.getElementById('mute-button');
const videoButton = document.getElementById('video-button');
const screenButton = document.getElementById('screen-button');

document.getElementById('room-label').textContent = `Sala ${ROOM_ID.slice(0, 8)}…`;

function setStatus(text) {
  statusEl.textContent = text || '';
}

// ---------- Conexões ----------
const socket = io('/');
const myPeer = new Peer(undefined, {
  path: '/peerjs',
  host: window.location.hostname,
  port: window.location.port ||
    (window.location.protocol === 'https:' ? 443 : 80),
  secure: window.location.protocol === 'https:',
});

const peers = new Map(); // userId -> chamada PeerJS
const peerNames = new Map(); // userId -> nome
const tiles = new Map(); // userId -> elemento do vídeo
let myStream = null;
let screenStream = null;
let myUserId = null;

// ---------- Vídeo ----------
function createTile(userId, name, { muted = false } = {}) {
  removeTile(userId);
  const tile = document.createElement('div');
  tile.className = 'tile';

  const video = document.createElement('video');
  video.autoplay = true;
  video.playsInline = true;
  video.muted = muted;

  const label = document.createElement('span');
  label.className = 'tile-label';
  label.textContent = name;

  tile.append(video, label);
  videoGrid.append(tile);
  tiles.set(userId, tile);
  return video;
}

function removeTile(userId) {
  const tile = tiles.get(userId);
  if (tile) {
    tile.remove();
    tiles.delete(userId);
  }
}

function attachStream(video, stream) {
  video.srcObject = stream;
  video.addEventListener('loadedmetadata', () => {
    video.play().catch(() => {});
  }, { once: true });
}

async function getLocalStream() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus('Este navegador não suporta câmera/microfone aqui (é preciso localhost ou HTTPS). Você entrou só no chat.');
    return new MediaStream();
  }
  try {
    return await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  } catch (err) {
    try {
      const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStatus('Câmera indisponível ou negada — você entrou só com áudio.');
      return audioOnly;
    } catch (err2) {
      setStatus('Câmera e microfone negados — você entrou só ouvindo e no chat.');
      return new MediaStream();
    }
  }
}

function registerCall(userId, call) {
  peers.set(userId, call);
  call.on('stream', (remoteStream) => {
    const video = createTile(userId, peerNames.get(userId) || 'Participante');
    attachStream(video, remoteStream);
  });
  call.on('close', () => {
    peers.delete(userId);
    removeTile(userId);
  });
  call.on('error', () => {
    peers.delete(userId);
    removeTile(userId);
  });
}

function connectToNewUser(userId, name) {
  if (!userId || userId === myUserId || peers.has(userId)) return;
  if (name) peerNames.set(userId, name);
  const call = myPeer.call(userId, myStream);
  if (call) registerCall(userId, call);
}

// ---------- Chat (sempre via textContent: sem XSS) ----------
function addMessage({ name, text, time }) {
  const item = document.createElement('li');
  item.className = 'message' + (name === myName ? ' mine' : '');

  const head = document.createElement('div');
  head.className = 'message-head';
  const author = document.createElement('strong');
  author.textContent = name;
  const when = document.createElement('time');
  when.textContent = new Date(time).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  head.append(author, when);

  const body = document.createElement('p');
  body.textContent = text;

  item.append(head, body);
  messagesEl.append(item);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

messageForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  socket.emit('message', { text });
  chatInput.value = '';
  chatInput.focus();
});

// ---------- Participantes ----------
function renderParticipants(participants) {
  participantsBadge.textContent = String(participants.length);
  participantCount.textContent = String(participants.length);
  participantsList.replaceChildren();
  for (const participant of participants) {
    peerNames.set(participant.userId, participant.name);
    const item = document.createElement('li');
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = participant.name.trim().charAt(0).toUpperCase() || '?';
    const label = document.createElement('span');
    label.textContent = participant.userId === myUserId
      ? `${participant.name} (você)`
      : participant.name;
    item.append(avatar, label);
    participantsList.append(item);

    const tile = tiles.get(participant.userId);
    if (tile) tile.querySelector('.tile-label').textContent = participant.name;
  }
}

// ---------- Painel lateral ----------
function showPanel(which) {
  const chat = which === 'chat';
  document.getElementById('panel-chat').classList.toggle('hidden', !chat);
  document.getElementById('panel-participants').classList.toggle('hidden', chat);
  document.getElementById('tab-chat').classList.toggle('active', chat);
  document.getElementById('tab-participants').classList.toggle('active', !chat);
  document.getElementById('tab-chat').setAttribute('aria-selected', String(chat));
  document.getElementById('tab-participants').setAttribute('aria-selected', String(!chat));
  sidebar.classList.add('open');
}

document.getElementById('tab-chat').addEventListener('click', () => showPanel('chat'));
document.getElementById('tab-participants').addEventListener('click', () => showPanel('participants'));
document.getElementById('chat-button').addEventListener('click', () => showPanel('chat'));
document.getElementById('participants-button').addEventListener('click', () => showPanel('participants'));
document.getElementById('close-sidebar').addEventListener('click', () => {
  sidebar.classList.remove('open');
});

// ---------- Controles ----------
function updateToggle(button, off, offLabel, onLabel) {
  button.classList.toggle('off', off);
  button.setAttribute('aria-pressed', String(off));
  button.querySelector('span').textContent = off ? offLabel : onLabel;
}

muteButton.addEventListener('click', () => {
  const track = myStream && myStream.getAudioTracks()[0];
  if (!track) return setStatus('Nenhum microfone ativo nesta reunião.');
  track.enabled = !track.enabled;
  updateToggle(muteButton, !track.enabled, 'Ativar som', 'Silenciar');
});

videoButton.addEventListener('click', () => {
  const track = myStream && myStream.getVideoTracks()[0];
  if (!track) return setStatus('Nenhuma câmera ativa nesta reunião.');
  track.enabled = !track.enabled;
  updateToggle(videoButton, !track.enabled, 'Ligar câmera', 'Desligar câmera');
});

async function replaceVideoTrack(track) {
  const jobs = [];
  for (const call of peers.values()) {
    const sender = call.peerConnection &&
      call.peerConnection.getSenders().find((s) => s.track && s.track.kind === 'video');
    if (sender) jobs.push(sender.replaceTrack(track));
  }
  await Promise.allSettled(jobs);
}

async function stopScreenShare() {
  if (!screenStream) return;
  screenStream.getTracks().forEach((track) => track.stop());
  screenStream = null;
  const cameraTrack = myStream && myStream.getVideoTracks()[0];
  if (cameraTrack) await replaceVideoTrack(cameraTrack);
  const myVideo = tiles.get('me') && tiles.get('me').querySelector('video');
  if (myVideo && myStream) myVideo.srcObject = myStream;
  updateToggle(screenButton, false, 'Parar de compartilhar', 'Compartilhar tela');
}

screenButton.addEventListener('click', async () => {
  if (screenStream) return stopScreenShare();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    return setStatus('Compartilhamento de tela não é suportado neste navegador.');
  }
  if (!myStream || !myStream.getVideoTracks()[0]) {
    return setStatus('Compartilhar tela precisa da câmera ativa nesta versão.');
  }
  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  } catch (err) {
    return setStatus('Compartilhamento de tela cancelado.');
  }
  const screenTrack = screenStream.getVideoTracks()[0];
  screenTrack.addEventListener('ended', stopScreenShare);
  await replaceVideoTrack(screenTrack);
  const myVideo = tiles.get('me') && tiles.get('me').querySelector('video');
  if (myVideo) myVideo.srcObject = screenStream;
  updateToggle(screenButton, true, 'Parar de compartilhar', 'Compartilhar tela');
});

async function copyRoomLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    setStatus('Link da sala copiado. É só mandar pra quem vai entrar.');
  } catch (err) {
    window.prompt('Copie o link da sala:', window.location.href);
  }
}

document.getElementById('copy-link-button').addEventListener('click', copyRoomLink);
document.getElementById('copy-link-top').addEventListener('click', copyRoomLink);

document.getElementById('leave-button').addEventListener('click', () => {
  if (screenStream) screenStream.getTracks().forEach((track) => track.stop());
  if (myStream) myStream.getTracks().forEach((track) => track.stop());
  for (const call of peers.values()) call.close();
  myPeer.destroy();
  socket.disconnect();
  document.getElementById('left-overlay').classList.remove('hidden');
});

// ---------- Entrada na sala ----------
(async () => {
  myStream = await getLocalStream();
  const myVideo = createTile('me', `${myName} (você)`, { muted: true });
  attachStream(myVideo, myStream);
  if (!myStream.getAudioTracks()[0]) muteButton.disabled = true;
  if (!myStream.getVideoTracks()[0]) videoButton.disabled = true;

  myPeer.on('call', (call) => {
    if (peers.has(call.peer)) {
      call.close();
      return;
    }
    call.answer(myStream);
    registerCall(call.peer, call);
  });

  socket.on('user-connected', ({ userId, name }) => connectToNewUser(userId, name));
  socket.on('user-disconnected', (userId) => {
    const call = peers.get(userId);
    if (call) call.close();
    peers.delete(userId);
    removeTile(userId);
  });
  socket.on('participants', renderParticipants);
  socket.on('createMessage', addMessage);

  myPeer.on('open', (id) => {
    myUserId = id;
    socket.emit('join-room', ROOM_ID, id, myName);
  });
  myPeer.on('error', (err) => {
    setStatus(`Erro de conexão de mídia (${err.type || 'desconhecido'}). O chat continua funcionando.`);
  });
})();
