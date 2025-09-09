// src/components/ChatMessage.tsx
import React from "react";
import ChatbotIcon from "./ChatbotIcon";

type ChatMsg = {
  role: "user" | "assistant" | "model"; // accept both labels for bot
  text: string;
  isError?: boolean; // optional error flag
};

type Props = { chat: ChatMsg };

const ChatMessage: React.FC<Props> = ({ chat }) => {
  const isBot = chat.role === "assistant" || chat.role === "model";

  return (
    <div className={`message ${isBot ? "bot" : "user"}-message ${chat.isError ? "error-message" : ""}`}>
      {isBot && <ChatbotIcon />}
      <p className="message-text">{chat.text}</p>
    </div>
  );
};

export default ChatMessage;
