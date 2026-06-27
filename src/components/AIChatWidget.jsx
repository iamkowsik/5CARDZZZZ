import React, { useState, useRef, useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';
import { getAIChatResponse } from '../utils/aiService';

export default function AIChatWidget() {
  const { players, history, eliminationScore, guestName } = useGameState();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);
    try {
      const response = await getAIChatResponse(userMsg, {
        players, history, eliminationScore, guestName,
        chatHistory: messages.slice(-10)
      });
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I couldn't process that. Try again!" }]);
    }
    setLoading(false);
  };

  const quickQuestions = ['Who is winning?', 'What should I do?', 'Who will win?', 'Strategy?'];

  return (
    <>
      {/* ─── Chat panel ─────────────────────────────── */}
      {isOpen && (
        <div style={{
          position: 'fixed',
          bottom: '5rem',
          right: '1.25rem',
          zIndex: 900,
          width: 'min(340px, calc(100vw - 2.5rem))',
          height: '420px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(6,182,212,0.1)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'chatSlideUp 0.3s cubic-bezier(0.34,1.56,0.64,1)',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0.875rem 1rem',
            background: 'var(--gradient-accent)',
            color: 'var(--bg-deep)',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.25rem' }}>🤖</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>AI Assistant</div>
                <div style={{ fontSize: '0.7rem', opacity: 0.8 }}>Ask me anything</div>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} style={{
              background: 'transparent', border: 'none',
              color: 'var(--bg-deep)', fontSize: '1.25rem',
              cursor: 'pointer', padding: '0.25rem', opacity: 0.8,
            }}>✕</button>
          </div>

          {/* Messages */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: '0.75rem',
            display: 'flex', flexDirection: 'column', gap: '0.5rem',
            background: 'var(--bg-secondary)',
          }}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', padding: '1rem 0.5rem' }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>👋</div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.75rem' }}>
                  Hi! Ask me about the game strategy.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', justifyContent: 'center' }}>
                  {quickQuestions.map(q => (
                    <button key={q} onClick={() => setInput(q)} style={{
                      background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-full)', padding: '0.375rem 0.625rem',
                      fontSize: '0.7rem', color: 'var(--text-secondary)', cursor: 'pointer',
                    }}>{q}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} style={{
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                background: msg.role === 'user' ? 'var(--accent)' : 'var(--bg-card)',
                color: msg.role === 'user' ? 'var(--bg-deep)' : 'var(--text-primary)',
                borderRadius: 'var(--radius-lg)',
                padding: '0.5rem 0.75rem',
                fontSize: '0.8rem', lineHeight: '1.4',
                border: msg.role === 'user' ? 'none' : '1px solid var(--border-subtle)',
              }}>
                {msg.role === 'assistant' && (
                  <div style={{ fontSize: '0.65rem', color: 'var(--accent)', marginBottom: '0.125rem', fontWeight: 600 }}>
                    🤖 AI
                  </div>
                )}
                {msg.content}
              </div>
            ))}
            {loading && (
              <div style={{ alignSelf: 'flex-start', background: 'var(--bg-card)', borderRadius: 'var(--radius-lg)', padding: '0.5rem 0.75rem' }}>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  {[0,1,2].map(i => (
                    <div key={i} style={{
                      width: '5px', height: '5px', background: 'var(--accent)', borderRadius: '50%',
                      animation: 'chatBounce 1s infinite', animationDelay: `${i * 0.15}s`
                    }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div style={{ padding: '0.625rem', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-card)', flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: '0.375rem' }}>
              <input
                type="text" value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="Type a message..."
                disabled={loading}
                style={{
                  flex: 1, padding: '0.5rem 0.75rem', fontSize: '0.8rem',
                  background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none',
                }}
              />
              <button onClick={handleSend} disabled={loading || !input.trim()} style={{
                background: 'var(--gradient-accent)', color: 'var(--bg-deep)',
                border: 'none', borderRadius: 'var(--radius-md)',
                padding: '0.5rem 0.75rem', fontWeight: 700, fontSize: '0.9rem',
                cursor: loading ? 'wait' : 'pointer',
              }}>➤</button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Floating toggle button ──────────────────── */}
      <button
        onClick={() => setIsOpen(o => !o)}
        title="AI Chat Assistant"
        style={{
          position: 'fixed',
          bottom: '1.25rem',
          right: '4.75rem',
          zIndex: 900,
          width: '2.75rem',
          height: '2.75rem',
          borderRadius: '50%',
          background: isOpen ? 'var(--accent)' : 'var(--bg-card)',
          border: '1px solid var(--glass-border)',
          boxShadow: isOpen
            ? '0 4px 20px rgba(6,182,212,0.45)'
            : 'var(--shadow-md)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1.15rem',
          transition: 'all 0.25s ease',
          color: isOpen ? 'var(--bg-deep)' : 'inherit',
        }}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      <style>{`
        @keyframes chatSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)   scale(1);    }
        }
        @keyframes chatBounce {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(-4px); }
        }
      `}</style>
    </>
  );
}