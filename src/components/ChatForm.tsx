// ChatForm.tsx
import React from "react";
import { useRef } from "react";
export type ChatMsg = { role: 'user' | 'assistant' | 'model'; text: string };

type Props = {
    setChatHistory: React.Dispatch<React.SetStateAction<ChatMsg[]>>;
    generateBotResponse: (history: ChatMsg[]) => void;
    chatHistory: ChatMsg[];
};

const ChatForm: React.FC<Props> = ({ chatHistory, setChatHistory, generateBotResponse }) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const userMessage = (inputRef.current?.value ?? '').trim();
        if (!userMessage) return;

        setChatHistory(prev => [...prev, { role: 'user', text: userMessage }]);
        if (inputRef.current) inputRef.current.value = '';


        setTimeout(() => {
            // Add "Thinking" message from assistant
            setChatHistory(prev => [...prev, { role: 'assistant', text: "Thinking" }]);
            // Call the function to generate bot response
            generateBotResponse([...chatHistory, { role: 'user', text: userMessage }]);

        }, 600);
    };

    return (
        <form className="chat-form" onSubmit={handleFormSubmit}>
            <input ref={inputRef} type="text" placeholder="Message..." className="message-input" />
            <button type="submit" className="material-symbols-rounded" aria-label="Send">➤</button>
        </form>
    );
};
export default ChatForm;