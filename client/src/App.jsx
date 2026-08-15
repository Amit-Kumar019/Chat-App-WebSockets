import Login from "./components/Login.jsx";
import ChatRoom from "./components/ChatRoom.jsx";
import { useChatSocket } from "./hooks/useChatSocket.js";

export default function App() {
  const {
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
  } = useChatSocket();

  if (!roomId) {
    return <Login onCreateRoom={createRoom} onJoinRoom={joinRoom} error={error} />;
  }

  return (
    <ChatRoom
      roomId={roomId}
      users={users}
      selfId={selfId}
      conversations={conversations}
      onSendRoomMessage={sendRoomMessage}
      onSendPrivateMessage={sendPrivateMessage}
      onLeave={leaveRoom}
    />
  );
}
