import { useState } from "react";

export default function Login({ onCreateRoom, onJoinRoom, error }) {
  const [username, setUsername] = useState("");
  const [roomIdInput, setRoomIdInput] = useState("");

  return (
    <div className="login-screen">
      <h1>💬 WS Chat</h1>
      <p className="sub">Private messaging over raw WebSockets.</p>

      <label htmlFor="username">Your name</label>
      <input
        id="username"
        type="text"
        placeholder="e.g. Username"
        maxLength={24}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />

      <button className="btn-primary" onClick={() => onCreateRoom(username)}>
        Create Room
      </button>

      <hr />

      <label htmlFor="room-id-input">Have a room ID?</label>
      <input
        id="room-id-input"
        type="text"
        placeholder="e.g. X7K2QP"
        maxLength={6}
        style={{ textTransform: "uppercase" }}
        value={roomIdInput}
        onChange={(e) => setRoomIdInput(e.target.value.toUpperCase())}
        onKeyDown={(e) => {
          if (e.key === "Enter") onJoinRoom(username, roomIdInput);
        }}
      />
      <button
        className="btn-secondary"
        onClick={() => onJoinRoom(username, roomIdInput)}
      >
        Join Room
      </button>

      <div className="login-error">{error}</div>
    </div>
  );
}
