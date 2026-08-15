import { useCallback, useRef, useState } from "react";

// Resolve the WebSocket server URL with env overrides first.
// For split deploys (Vercel frontend + Render backend), set VITE_WS_URL.
function getSocketUrl() {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured && configured.trim()) return configured.trim();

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
    [appendMessage],
  );

  const connect = useCallback(
    (onOpenAction) => {
      const socket = new WebSocket(getSocketUrl());
      wsRef.current = socket;

      socket.addEventListener("open", () => {
        setConnected(true);
        if (onOpenAction) onOpenAction();
      });

      socket.addEventListener("message", (event) =>
        handleServerMessage(event.data),
      );

      socket.addEventListener("close", () => {
        setConnected(false);
      });

      socket.addEventListener("error", () => {
        setError(
          "Could not connect to the WebSocket server. Check VITE_WS_URL or ensure the backend is running.",
        );
      });
    },
    [handleServerMessage],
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
    [connect, sendRaw],
  );

  const joinRoom = useCallback(
    (username, targetRoomId) => {
      setError("");
      connect(() =>
        sendRaw({ type: "join_room", username, roomId: targetRoomId }),
      );
    },
    [connect, sendRaw],
  );

  const sendRoomMessage = useCallback(
    (text) => {
      sendRaw({ type: "room_message", text });
    },
    [sendRaw],
  );

  const sendPrivateMessage = useCallback(
    (toUserId, text) => {
      pendingPrivateTarget.current = toUserId;
      sendRaw({ type: "private_message", to: toUserId, text });
    },
    [sendRaw],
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
