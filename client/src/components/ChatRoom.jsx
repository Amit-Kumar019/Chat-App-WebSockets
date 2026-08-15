import { useState } from "react";
import Sidebar from "./Sidebar.jsx";
import MessageList from "./MessageList.jsx";
import Composer from "./Composer.jsx";

export default function ChatRoom({
  roomId,
  users,
  selfId,
  conversations,
  onSendRoomMessage,
  onSendPrivateMessage,
  onLeave,
}) {
  const [currentView, setCurrentView] = useState("room");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const messages = conversations[currentView] || [];
  const isPrivate = currentView !== "room";
  const partnerName = isPrivate ? users[currentView] || "Unknown user" : null;
  const otherUserCount = Object.keys(users).filter(
    (id) => id !== selfId,
  ).length;
  const hasRealMessages = messages.some((m) => m.type !== "system");
  const showRoomInviteState =
    !isPrivate && otherUserCount === 0 && !hasRealMessages;

  const handleSend = (text) => {
    if (isPrivate) {
      onSendPrivateMessage(currentView, text);
    } else {
      onSendRoomMessage(text);
    }
  };

  return (
    <div className="app">
      <div
        className={"layout" + (sidebarCollapsed ? " sidebar-collapsed" : "")}
      >
        <Sidebar
          roomId={roomId}
          users={users}
          selfId={selfId}
          currentView={currentView}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() => setSidebarCollapsed((value) => !value)}
          onSwitchView={setCurrentView}
          onLeave={onLeave}
        />

        <div className="main">
          <div className="main-header">
            <span id="main-title">
              {isPrivate ? `🔒 ${partnerName}` : "# Room chat"}
            </span>
            <span className="tag">
              {isPrivate
                ? "private message · only you two can see this"
                : "visible to everyone in the room"}
            </span>
          </div>

          {showRoomInviteState ? (
            <div className="empty-room-state">
              <div className="empty-room-label">Share this Room ID</div>
              <div className="empty-room-id">{roomId}</div>
            </div>
          ) : (
            <MessageList messages={messages} selfId={selfId} />
          )}
          <Composer onSend={handleSend} />
        </div>
      </div>
    </div>
  );
}
