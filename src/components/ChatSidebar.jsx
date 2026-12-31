// Copyright (c) 2026 Anup Ranjan. Licensed under Apache 2.0 (https://www.apache.org/licenses/LICENSE-2.0)
import { useState, useEffect, useRef } from "react";
import { fetchChat } from "../api";

// NR-218: every message is sent to search-api's /chat, which searches the
// catalog for it and answers from those products. Greeting/notice messages
// (local: true) are UI-only and never sent as conversation history.
const GREETING = {
  role: "assistant", local: true,
  content: "Hi! Tell me what you're looking for and I'll search the store for you. Follow-up questions like \"which of these is cheapest?\" work too.",
};

export default function ChatSidebar({ open, onClose, currentQuery }) {
  const [messages, setMessages] = useState([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100);
  }, [open]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;
    const newMessages = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    try {
      const history = newMessages
        .filter(m => !m.local)
        .map(m => ({ role: m.role, content: m.content }));
      const data = await fetchChat({ messages: history, screenQuery: currentQuery });
      setMessages(prev => [...prev, {
        role: "assistant",
        content: data.answer,
        products: data.answerOk ? (data.products || []).slice(0, 3) : [],
        searchQuery: data.searchQuery,
        local: !data.answerOk,
      }]);
    } catch (e) {
      setMessages(prev => [...prev, {
        role: "assistant", local: true,
        // NR-243: the BFF limits AI use per shopper; say so instead of "unavailable".
        content: e.code === "AI_RATE_LIMITED" ? e.message : "Sorry, the assistant isn't available right now. Please try again in a moment.",
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => setMessages([{
    role: "assistant", local: true,
    content: "Chat cleared. What can I help you find?",
  }]);

  if (!open) return null;

  return (
    <div style={{
      position: "fixed", right: 0, top: 0, bottom: 0,
      width: 360, background: "#131921",
      boxShadow: "-4px 0 20px rgba(0,0,0,0.4)",
      display: "flex", flexDirection: "column",
      zIndex: 200, fontFamily: "'DM Mono', monospace",
    }}>
      <div style={{
        padding: "16px 20px", borderBottom: "1px solid rgba(255,255,255,0.1)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div>
          <div style={{ color: "#ff9900", fontWeight: 700, fontSize: 14, letterSpacing: 0.5 }}>
            ✦ AI Assistant
          </div>
          <div style={{ color: "#888", fontSize: 10, marginTop: 2 }}>
            Searches the store for every message
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={clearChat} style={{
            background: "rgba(255,255,255,0.08)", border: "none",
            borderRadius: 4, padding: "5px 10px", cursor: "pointer",
            color: "#888", fontSize: 11,
          }}>clear</button>
          <button onClick={onClose} style={{
            background: "none", border: "none", cursor: "pointer",
            color: "#888", fontSize: 18, lineHeight: 1, padding: 4,
          }}>✕</button>
        </div>
      </div>

      {currentQuery && (
        <div style={{
          margin: "10px 16px 0",
          background: "rgba(255,153,0,0.1)", border: "1px solid rgba(255,153,0,0.2)",
          borderRadius: 6, padding: "6px 12px", fontSize: 11, color: "#ff9900",
        }}>
          🔎 Follow-ups use your search <span style={{ color: "#888" }}>"{currentQuery}"</span>
        </div>
      )}

      <div style={{
        flex: 1, overflowY: "auto", padding: "16px",
        display: "flex", flexDirection: "column", gap: 12,
      }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{
              maxWidth: "85%",
              background: msg.role === "user" ? "#ff9900" : "rgba(255,255,255,0.08)",
              color: msg.role === "user" ? "#131921" : "#e0e0e0",
              borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
              padding: "10px 14px", fontSize: 13, lineHeight: 1.6,
              fontWeight: msg.role === "user" ? 600 : 400,
            }}>
              {msg.content}
              {msg.products?.length > 0 && (
                <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
                  <div style={{ fontSize: 10, color: "#888", marginBottom: 4 }}>
                    From a search for "{msg.searchQuery}":
                  </div>
                  {msg.products.map(p => (
                    <div key={p.productId} style={{ fontSize: 11, color: "#ccc", lineHeight: 1.5 }}>
                      • {p.title?.length > 60 ? p.title.slice(0, 60) + "…" : p.title}
                      {p.price != null && <span style={{ color: "#ff9900" }}> · ${p.price.toFixed(2)}</span>}
                      {p.rating != null && <span style={{ color: "#888" }}> · ★{p.rating.toFixed(1)}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{
              background: "rgba(255,255,255,0.08)",
              borderRadius: "16px 16px 16px 4px",
              padding: "10px 16px", color: "#ff9900", fontSize: 18, letterSpacing: 4,
            }}>···</div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {messages.length <= 1 && (
        <div style={{ padding: "0 16px 12px", display: "flex", flexWrap: "wrap", gap: 6 }}>
          {["Warm boots under $100", "Best rated wireless earbuds", "Gift ideas for someone who runs", "Kitchen knife set for a beginner"].map(s => (
            <button key={s} onClick={() => { setInput(s); inputRef.current?.focus(); }} style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 12, padding: "5px 10px",
              fontSize: 11, color: "#aaa", cursor: "pointer",
              fontFamily: "'DM Mono', monospace",
            }}>{s}</button>
          ))}
        </div>
      )}

      <div style={{
        padding: "12px 16px", borderTop: "1px solid rgba(255,255,255,0.1)",
        display: "flex", gap: 8,
      }}>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
          placeholder="What are you looking for?"
          style={{
            flex: 1, background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: 8, padding: "10px 12px",
            color: "#fff", fontSize: 13,
            fontFamily: "'DM Mono', monospace",
          }}
        />
        <button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          style={{
            background: loading || !input.trim() ? "rgba(255,153,0,0.3)" : "#ff9900",
            border: "none", borderRadius: 8, padding: "10px 14px",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            color: "#131921", fontSize: 16, fontWeight: 700, transition: "background 0.15s",
          }}
        >↑</button>
      </div>
    </div>
  );
}
