import { useCallback, useRef, useState } from "react";

// Where the WebSocket server lives. In dev, Vite serves the React app on
// :5173 while the Node server runs separately on :3001, so we hard-code
// that during development. In production (server serving the built app),
// the socket is opened against the same host that served the page.
function getSocketUrl() {
  const isDev = import.meta.env.DEV;
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  if (isDev) return `${protocol}//${window.location.hostname}:3001`;
  return `${protocol}//${window.location.host}`;
}

/**
 * useChatSocket
 * -------------
 * Encapsulates the entire WebSocket protocol from server.js:
 *   create_room / join_room / room_message / private_message / leave_room
 * and exposes plain React state + action functions to the UI.
 */
export function useChatSocket() {
  const wsRef = useRef(null);
  const pendingPrivateTarget = useRef(null);

  const [connected, setConnected] = useState(false);
  const [selfId, setSelfId] = useState(null);
  const [roomId, setRoomId] = useState(null);
  const [users, setUsers] = useState({}); // { [id]: username }
  const [conversations, setConversations] = useState({ room: [] }); // { view: [messages] }
  const [error, setError] = useState("");

  const appendMessage = useCallback((view, message) => {
    setConversations((prev) => {
      const list = prev[view] ? [...prev[view]] : [];
      list.push(message);
      return { ...prev, [view]: list };
    });
  }, []);

  const handleServerMessage = useCallback(
    (raw) => {
      const msg = JSON.parse(raw);

      switch (msg.type) {
        case "welcome":
          setSelfId(msg.clientId);
          break;

        case "joined": {
          setRoomId(msg.roomId);
          setSelfId(msg.selfId);
          const userMap = {};
          msg.users.forEach((u) => (userMap[u.id] = u.username));
          setUsers(userMap);
          setError("");
          break;
        }

        case "user_joined":
          setUsers((prev) => ({ ...prev, [msg.user.id]: msg.user.username }));
          appendMessage("room", {
            type: "system",
            text: `${msg.user.username} joined the room.`,
            time: Date.now(),
          });
          break;

        case "user_left": {
          setUsers((prev) => {
            const name = prev[msg.userId];
            appendMessage("room", {
              type: "system",
              text: `${name || "Someone"} left the room.`,
              time: Date.now(),
            });
            const next = { ...prev };
            delete next[msg.userId];
            return next;
          });
          break;
        }

        case "room_message":
          appendMessage("room", msg);
          break;

        case "private_message": {
          let view;
          if (msg.from === wsRef.current?.selfIdSnapshot) {
            view = pendingPrivateTarget.current;
            pendingPrivateTarget.current = null;
          } else {
            view = msg.from;
          }
          appendMessage(view || msg.from, msg);
          break;
        }

        case "error":
          setError(msg.message);
          break;

        default:
          break;
      }
    },
    [appendMessage]
  );

  const connect = useCallback(
    (onOpenAction) => {
      const socket = new WebSocket(getSocketUrl());
      wsRef.current = socket;

      socket.addEventListener("open", () => {
        setConnected(true);
        if (onOpenAction) onOpenAction();
      });

      socket.addEventListener("message", (event) => handleServerMessage(event.data));

      socket.addEventListener("close", () => {
        setConnected(false);
      });

      socket.addEventListener("error", () => {
        setError("Could not connect to the server. Is it running on port 3001?");
      });
    },
    [handleServerMessage]
  );

  const sendRaw = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  // Keep selfId accessible inside the message handler closure above.
  const setSelfIdTracked = useCallback((id) => {
    setSelfId(id);
    if (wsRef.current) wsRef.current.selfIdSnapshot = id;
  }, []);

  const createRoom = useCallback(
    (username) => {
      setError("");
      connect(() => sendRaw({ type: "create_room", username }));
    },
    [connect, sendRaw]
  );

  const joinRoom = useCallback(
    (username, targetRoomId) => {
      setError("");
      connect(() => sendRaw({ type: "join_room", username, roomId: targetRoomId }));
    },
    [connect, sendRaw]
  );

  const sendRoomMessage = useCallback(
    (text) => {
      sendRaw({ type: "room_message", text });
    },
    [sendRaw]
  );

  const sendPrivateMessage = useCallback(
    (toUserId, text) => {
      pendingPrivateTarget.current = toUserId;
      sendRaw({ type: "private_message", to: toUserId, text });
    },
    [sendRaw]
  );

  const leaveRoom = useCallback(() => {
    sendRaw({ type: "leave_room" });
    if (wsRef.current) wsRef.current.close();
  }, [sendRaw]);

  // Sync selfId onto the socket instance whenever it changes, so the
  // message handler (which reads wsRef.current.selfIdSnapshot) stays correct.
  if (wsRef.current && wsRef.current.selfIdSnapshot !== selfId) {
    wsRef.current.selfIdSnapshot = selfId;
  }

  return {
    connected,
    selfId,
    roomId,
    users,
    conversations,
    error,
    createRoom,
    joinRoom,
    sendRoomMessage,
    sendPrivateMessage,
    leaveRoom,
    setSelfId: setSelfIdTracked,
  };
}
