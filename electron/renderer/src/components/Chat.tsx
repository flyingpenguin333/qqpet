import { useState } from "react";

interface ChatProps {
  onSend: (message: string) => void;
  connected: boolean;
}

interface ChatMessage {
  role: "user" | "pet";
  text: string;
}

export function Chat({ onSend, connected }: ChatProps) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages((prev) => [...prev, { role: "user", text: input }]);
    onSend(input);
    setInput("");
  };

  // TODO: receive pet replies via WebSocket and push to messages

  return (
    <div className="chat">
      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="empty">和小龙虾说点什么吧</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`chat-message ${msg.role}`}>
            {msg.text}
          </div>
        ))}
      </div>
      <div className="chat-input-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder={connected ? "输入消息..." : "未连接"}
          disabled={!connected}
        />
        <button onClick={handleSend} disabled={!connected}>
          发送
        </button>
      </div>
    </div>
  );
}
