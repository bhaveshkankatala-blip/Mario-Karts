import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', game: 'HYPERDRIFT AG', port: PORT });
});

// Resolve compiled /client/dist whether running via tsx (server/src) or compiled node (server/dist/server/src)
const candidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
];
const clientDist = candidates.find((p) => fs.existsSync(path.join(p, 'index.html')));

if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
});

const roomManager = new RoomManager(io);
io.on('connection', (socket) => {
  roomManager.registerSocket(socket);
});

server.listen(PORT, HOST, () => {
  console.log(`[HYPERDRIFT AG] Server listening on http://${HOST}:${PORT}`);
  if (clientDist) {
    console.log(`[HYPERDRIFT AG] Serving static client bundle from ${clientDist}`);
  } else {
    console.log(`[HYPERDRIFT AG] Running API/Socket server (run client via Vite in dev or npm run build for single-port prod)`);
  }
});
