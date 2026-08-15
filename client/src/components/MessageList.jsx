import { useEffect, useRef } from "react";

export default function MessageList({ messages, selfId }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  return (
    <div className="messages">
      {messages.map((m, i) => {
        if (m.type === "system") {
          return (
            <div className="msg system" key={i}>
              <div className="bubble">{m.text}</div>
            </div>
          );
        }
        const isSelf = m.from === selfId;
        const time = new Date(m.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        return (
          <div className={"msg" + (isSelf ? " self" : "")} key={i}>
            <div className="meta">
              {isSelf ? "You" : m.username} · {time}
            </div>
            <div className="bubble">{m.text}</div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
