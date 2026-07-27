const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve static assets from current directory
app.use(express.static(path.join(__dirname)));

// Serve index.html for root path
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Room state storage: roomCode -> Set of ws clients
const rooms = new Map();

wss.on('connection', (ws) => {
  let currentRoom = null;

  ws.on('message', (messageText) => {
    try {
      const data = JSON.parse(messageText);

      switch (data.type) {
        case 'join': {
          const roomCode = data.room;
          currentRoom = roomCode;

          // Initialize room set if not present
          if (!rooms.has(roomCode)) {
            rooms.set(roomCode, new Set());
          }

          // Add client to room
          rooms.get(roomCode).add(ws);
          console.log(`Client joined room: ${roomCode}. Total clients in room: ${rooms.get(roomCode).size}`);
          break;
        }

        case 'strike': {
          const roomCode = data.room;
          const number = data.number;

          if (rooms.has(roomCode)) {
            // Broadcast the strike to all other clients in the room
            rooms.get(roomCode).forEach((client) => {
              if (client !== ws && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({ type: 'strike', number }));
              }
            });
          }
          break;
        }

        case 'reset': {
          const roomCode = data.room;

          if (rooms.has(roomCode)) {
            // Broadcast reset command to all other clients in the room
            rooms.get(roomCode).forEach((client) => {
              if (client !== ws && client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({ type: 'reset' }));
              }
            });
          }
          break;
        }
      }
    } catch (err) {
      console.error('Error handling WebSocket message:', err);
    }
  });

  ws.on('close', () => {
    if (currentRoom && rooms.has(currentRoom)) {
      const roomSet = rooms.get(currentRoom);
      roomSet.delete(ws);
      console.log(`Client left room: ${currentRoom}. Remaining: ${roomSet.size}`);
      
      // Clean up empty room set
      if (roomSet.size === 0) {
        rooms.delete(currentRoom);
        console.log(`Room ${currentRoom} cleared.`);
      }
    }
  });
});

const PORT = process.env.PORT || 8000;
server.listen(PORT, () => {
  console.log(`Multiplayer Bingo server is running on http://localhost:${PORT}`);
});
