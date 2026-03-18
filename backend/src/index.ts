import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { Scanner } from './scanner';
import { setupImageRoutes } from './imageApi';
import { setupMetadataRoutes } from './metadataApi';
import { setupConfigRoutes } from './configApi';

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3001;

// Initialize the Peeker
const scanner = new Scanner();
scanner.startWatching();

io.on('connection', (socket) => {
  console.log(`Frontend connected: ${socket.id}`);
  
  // Send initial state
  socket.emit('initial-state', scanner.getContainers());

  socket.on('disconnect', () => {
    console.log(`Frontend disconnected: ${socket.id}`);
  });
});

// Broadcast changes
scanner.on('container-added', (container) => io.emit('container-added', container));
scanner.on('container-updated', (container) => io.emit('container-updated', container));
scanner.on('container-removed', (itemPath) => io.emit('container-removed', Buffer.from(itemPath).toString('base64')));
scanner.on('containers-cleared', () => {
  io.emit('initial-state', scanner.getContainers()); // Send empty state, then watcher will start adding new ones automatically
});

// REST API for containers
setupImageRoutes(app, scanner);
setupMetadataRoutes(app, scanner);
setupConfigRoutes(app, scanner);

app.get('/api/containers', (req, res) => {
  res.json(scanner.getContainers());
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

server.listen(PORT, () => {
  console.log(`Asset Manager Backend running on port ${PORT}`);
});
