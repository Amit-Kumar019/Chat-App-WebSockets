/**
 * server.js
 * ---------
 * WebSocket chat server used to learn how WebSockets work, paired with a
 * React frontend (see ../client).
 *
 *  - Create a room -> random room ID (e.g. "X7K2QP")
 *  - Join a room using that ID
 *  - Broadcast ("room") chat visible to everyone in the room
 *  - Private ("P2P-style") 1-to-1 messages relayed only between the two
 *    people involved (never broadcast to the whole room)
 *
 * In dev, the React app runs separately on Vite's dev server (port 5173)
 * and talks to this server over ws://localhost:3001. In production, run
 * `npm run build` inside /client and this server will also serve the built
 * static files from /client/dist.
 */

const http = require("http");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3001;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

const app = express();

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.length === 0) return true;
  return ALLOWED_ORIGINS.includes(origin);
}

// Allow browser requests from configured frontend origins.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.header("Access-Control-Allow-Origin", origin || "*");
    res.header("Vary", "Origin");
  }
  next();
});

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Serve the built React app if it exists (production mode).
const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.send(
      "WebSocket server is running. Start the React dev server in /client with `npm run dev` and open the printed localhost URL.",
    );
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// ---- In-memory state -----------------------------------------------------

// rooms: Map<roomId, Map<clientId, { ws, username }>>
const rooms = new Map();
// clientRoom: Map<clientId, roomId>
const clientRoom = new Map();

// ---- Helpers ---------------------------------------------------------------

function randomId(length = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // avoid confusing 0/O, 1/I
  let out = "";
  for (let i = 0; i < length; i++)
    out += chars[crypto.randomInt(0, chars.length)];
  return out;
}

function randomClientId() {
  return crypto.randomBytes(8).toString("hex");
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload));
}

function roomUserList(roomId) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return [...room.entries()].map(([id, info]) => ({
    id,
    username: info.username,
  }));
}

function broadcastToRoom(roomId, payload, exceptClientId = null) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const [id, info] of room.entries()) {
    if (id !== exceptClientId) send(info.ws, payload);
  }
}

function leaveRoom(clientId) {
  const roomId = clientRoom.get(clientId);
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (room) {
    room.delete(clientId);
    broadcastToRoom(roomId, { type: "user_left", userId: clientId });
    if (room.size === 0) rooms.delete(roomId);
  }
  clientRoom.delete(clientId);
}

// ---- WebSocket connection handling -----------------------------------------

wss.on("connection", (ws, req) => {
  if (!isAllowedOrigin(req.headers.origin)) {
    ws.close(1008, "Origin not allowed");
    return;
  }

  const clientId = randomClientId();
  ws.clientId = clientId;

  send(ws, { type: "welcome", clientId });

  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return send(ws, { type: "error", message: "Invalid JSON message." });
    }

    switch (msg.type) {
      case "create_room": {
        const username = (msg.username || "Anonymous").slice(0, 24);
        let roomId = randomId();
        while (rooms.has(roomId)) roomId = randomId();

        rooms.set(roomId, new Map());
        rooms.get(roomId).set(clientId, { ws, username });
        clientRoom.set(clientId, roomId);

        send(ws, {
          type: "joined",
          roomId,
          selfId: clientId,
          users: roomUserList(roomId),
        });
        break;
      }

      case "join_room": {
        const username = (msg.username || "Anonymous").slice(0, 24);
        const roomId = (msg.roomId || "").trim().toUpperCase();
        const room = rooms.get(roomId);

        if (!room) {
          send(ws, {
            type: "error",
            message: `Room "${roomId}" was not found.`,
          });
          break;
        }

        room.set(clientId, { ws, username });
        clientRoom.set(clientId, roomId);

        send(ws, {
          type: "joined",
          roomId,
          selfId: clientId,
          users: roomUserList(roomId),
        });
        broadcastToRoom(
          roomId,
          { type: "user_joined", user: { id: clientId, username } },
          clientId,
        );
        break;
      }

      case "room_message": {
        const roomId = clientRoom.get(clientId);
        const room = rooms.get(roomId);
        if (!room)
          return send(ws, { type: "error", message: "You are not in a room." });

        const info = room.get(clientId);
        broadcastToRoom(roomId, {
          type: "room_message",
          from: clientId,
          username: info.username,
          text: String(msg.text || "").slice(0, 2000),
          time: Date.now(),
        });
        break;
      }

      case "private_message": {
        const roomId = clientRoom.get(clientId);
        const room = rooms.get(roomId);
        if (!room)
          return send(ws, { type: "error", message: "You are not in a room." });

        const info = room.get(clientId);
        const target = room.get(msg.to);
        if (!target) {
          return send(ws, {
            type: "error",
            message: "That user is no longer in the room.",
          });
        }

        const payload = {
          type: "private_message",
          from: clientId,
          username: info.username,
          text: String(msg.text || "").slice(0, 2000),
          time: Date.now(),
        };
        send(target.ws, payload);
        send(ws, payload); // echo back so sender's own UI updates
        break;
      }

      case "leave_room":
        leaveRoom(clientId);
        break;

      default:
        send(ws, {
          type: "error",
          message: `Unknown message type: ${msg.type}`,
        });
    }
  });

  ws.on("close", () => leaveRoom(clientId));
});

server.listen(PORT, () => {
  console.log(`WebSocket chat server running at http://localhost:${PORT}`);
});
