# WS Chat — React + Node

The same WebSocket learning project as before, rebuilt with a **React**
frontend (Vite) and a **Node** backend (`ws` + Express). No database, no
auth — everything lives in memory so it's easy to read and reason about.

## Features

- **Room chat** — create a room, get a random 6-character ID (e.g.
  `X7K2QP`), share it, and chat with everyone who joins.
- **Private / "P2P" chat** — click a username in the sidebar to open a
  private 1-to-1 conversation. The server relays it only between those two
  connections, never broadcasting it — that's the "P2P" behavior. (True
  browser-to-browser WebRTC needs a signaling server + STUN/TURN, which is
  beyond a "learn WebSockets" project — this keeps the same peer-to-peer
  _concept_ using plain WebSockets.)
- **React frontend** — componentized: `Login`, `ChatRoom`, `Sidebar`,
  `MessageList`, `Composer`, plus a `useChatSocket` hook that owns the
  entire WebSocket protocol and exposes plain state to your components.
- **Node backend** — a small Express + `ws` server; the whole protocol is
  one `switch (msg.type)` block in `server/server.js`.

## Project structure

```
react-ws-chat/
├── package.json          # root: runs client + server together in dev
├── server/
│   ├── package.json
│   └── server.js          # Express + ws server
└── client/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── hooks/
        │   └── useChatSocket.js   # all WebSocket logic lives here
        └── components/
            ├── Login.jsx
            ├── ChatRoom.jsx
            ├── Sidebar.jsx
            ├── MessageList.jsx
            └── Composer.jsx
```

## Requirements

- [Node.js](https://nodejs.org/) v18+ (v16 works too, but 18+ recommended for Vite 5)

## Setup & run (development)

From the project root:

```bash
# 1. Install dependencies for the root, server, and client
npm install
npm run install:all

# 2. Start both the Node server (port 3001) and the React dev server (port 5173)
npm run dev
```

Open **http://localhost:5173** — that's the React app. It connects to the
WebSocket server at `ws://localhost:3001` automatically.

To test room + private chat, open `http://localhost:5173` in two browser
tabs, use different usernames, create a room in one tab, and join it from
the other using the room ID shown in the sidebar.

> Prefer running them separately? Two terminals:
>
> ```bash
> cd server && npm install && npm start   # terminal 1 — port 3001
> cd client && npm install && npm run dev # terminal 2 — port 5173
> ```

## Production build (single server, single port)

```bash
npm run build   # builds the React app into client/dist
cd server
npm start        # serves client/dist AND the WebSocket server on port 3001
```

Then just open **http://localhost:3001** — no separate dev server needed.

## Deploy: Vercel (frontend) + Render (backend)

1. Deploy `server/` as a **Web Service** on Render.
2. In Render, set env var:
   - `ALLOWED_ORIGINS=https://your-frontend.vercel.app`
3. After deploy, copy your backend URL:
   - `https://your-backend.onrender.com`
   - WebSocket URL will be `wss://your-backend.onrender.com`
4. Deploy this repo to Vercel (frontend only via `vercel.json`).
5. In Vercel project env vars, set:
   - `VITE_WS_URL=wss://your-backend.onrender.com`
6. Redeploy Vercel after setting env vars.

Notes:

- Keep `VITE_WS_URL` as `wss://...` in production.
- Local development still defaults to `ws://localhost:3001`.

## How it works (the WebSockets part)

1. **Connecting**: `useChatSocket.js` opens `new WebSocket(...)` against the
   Node server. The server assigns a random `clientId` to that connection
   and sends a `welcome` message back.
2. **Rooms live in memory** on the server: a `Map<roomId, Map<clientId, {ws, username}>>`.
   Creating a room just generates a random ID and registers the socket
   under it; joining looks the room up by ID.
3. **Broadcasting**: sending `{ type: "room_message", text }` triggers the
   server to loop over every socket in that room and call `.send()` — that
   loop is the entire mechanism behind "everyone in the room sees it".
4. **Private messaging**: `{ type: "private_message", to, text }` includes
   the target's `clientId`. The server looks up only that one socket (plus
   echoes the message back to the sender) instead of broadcasting — this is
   what makes it private / point-to-point.
5. **React side**: `useChatSocket` keeps `users`, `conversations` (keyed by
   `"room"` or a user id), `selfId`, and `roomId` as React state, updated
   every time a WebSocket message arrives. Components are purely
   presentational — they just render whatever state the hook gives them.
6. **Cleanup**: when a socket closes, the server removes it from its room
   and notifies everyone else (`user_left`).
