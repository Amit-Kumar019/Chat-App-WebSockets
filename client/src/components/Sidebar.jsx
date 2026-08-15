export default function Sidebar({
  roomId,
  users,
  selfId,
  currentView,
  collapsed,
  onToggleCollapsed,
  onSwitchView,
  onLeave,
}) {
  const otherUsers = Object.entries(users).filter(([id]) => id !== selfId);

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
  };

  return (
    <div className={"sidebar" + (collapsed ? " collapsed" : "")}>
      <button
        className="sidebar-toggle"
        onClick={onToggleCollapsed}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? "☰" : "◀"}
      </button>

      <div className="room-id-box" onClick={copyRoomId} title="Click to copy">
        {collapsed ? (
          <div className="id">{roomId.slice(0, 2)}</div>
        ) : (
          <>
            <div className="label">ROOM ID</div>
            <div className="id">{roomId}</div>
            <div className="hint">click to copy &amp; share</div>
          </>
        )}
      </div>

      <div
        className={"nav-item" + (currentView === "room" ? " active" : "")}
        onClick={() => onSwitchView("room")}
      >
        <span className="nav-icon">#</span>
        {!collapsed && <span className="nav-label">Room chat</span>}
      </div>

      {!collapsed && (
        <div className="section-label">People ({otherUsers.length})</div>
      )}
      <div>
        {otherUsers.map(([id, name]) => (
          <div
            key={id}
            className={"nav-item" + (currentView === id ? " active" : "")}
            onClick={() => onSwitchView(id)}
            title={name}
          >
            <span className="user-nav-content">
              <span className="badge-online" />
              {collapsed ? (
                <span className="nav-icon">
                  {name.slice(0, 1).toUpperCase()}
                </span>
              ) : (
                name
              )}
            </span>
          </div>
        ))}
      </div>

      <button className="leave-btn" onClick={onLeave}>
        {collapsed ? "↩" : "Leave room"}
      </button>
    </div>
  );
}
