import React, { useState, useEffect, useRef } from "react";
import { useApp } from "../AppContext";
import { API } from "../api";

const INITIAL_GREETING = {
  role: "assistant",
  content:
    "Hi! I'm your **Study Buddy**. Ask me to explain a topic from your notes, quiz you, or break down a difficult concept.",
};

const SUGGESTIONS = [
  "Summarize my notes into key takeaways",
  "Quiz me with 3 quick questions from my notes",
  "Explain the hardest topic in simple terms",
  "Make flashcards for my upcoming revision",
];

// Escape HTML entities first, then format **bold** and bullet lines cleanly
function formatMarkdown(text) {
  const escaped = String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const withBold = escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const lines = withBold.split("\n");

  let html = "";
  let inList = false;

  for (const line of lines) {
    const bulletMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += `<li>${bulletMatch[1]}</li>`;
    } else {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
      if (line.trim()) {
        html += `<p style="margin-bottom:6px">${line}</p>`;
      }
    }
  }

  if (inList) html += "</ul>";
  return html || escaped;
}

export default function BuddyPage() {
  const { folders } = useApp();
  const [messages, setMessages] = useState([INITIAL_GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(textToSend) {
    const clean = (textToSend ?? input).trim();
    if (!clean || loading) return;

    setError("");
    const userMsg = { role: "user", content: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      // Drop the initial assistant greeting so the FIRST message sent is always a user message
      const firstUserIdx = nextHistory.findIndex((m) => m.role === "user");
      const apiMessages = (firstUserIdx >= 0 ? nextHistory.slice(firstUserIdx) : [userMsg]).map(
        ({ role, content }) => ({ role, content })
      );

      const data = await API.chat({ messages: apiMessages, folders });
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply || "I didn't receive a reply." },
      ]);
    } catch (err) {
      setError(err.message || "Could not reach Study Buddy.");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function handleClear() {
    setMessages([INITIAL_GREETING]);
    setError("");
  }

  const showSuggestions = messages.length === 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div className="section-header" style={{ marginBottom: 0 }}>
        <p className="muted" style={{ fontSize: "14px" }}>
          Answers are grounded in your saved folders and notes.
        </p>
        <button type="button" className="btn btn-sm" onClick={handleClear}>
          Clear Chat
        </button>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="chat-box">
        <div className="chat-messages">
          {messages.map((msg, idx) => (
            <div key={idx} className={`bubble-row ${msg.role}`}>
              {msg.role === "assistant" ? (
                <div
                  className="bubble assistant"
                  dangerouslySetInnerHTML={{ __html: formatMarkdown(msg.content) }}
                />
              ) : (
                <div className="bubble user" style={{ whiteSpace: "pre-wrap" }}>
                  {msg.content}
                </div>
              )}
            </div>
          ))}

          {/* Suggestion chips shown only at the start */}
          {showSuggestions && (
            <div className="chips-row" style={{ marginTop: "6px" }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="chip"
                  onClick={() => sendMessage(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="bubble-row assistant">
              <div className="bubble assistant muted">Study Buddy is thinking...</div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="chat-input-bar">
          <textarea
            className="textarea"
            rows={2}
            placeholder="Ask a question... (Enter to send, Shift+Enter for new line)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading || !input.trim()}
            onClick={() => sendMessage()}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
