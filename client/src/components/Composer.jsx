import { useState } from "react";

export default function Composer({ onSend }) {
  const [text, setText] = useState("");

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText("");
  };

  return (
    <div className="composer">
      <input
        type="text"
        placeholder="Type a message and hit Enter…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        autoFocus
      />
      <button onClick={submit}>Send</button>
    </div>
  );
}
