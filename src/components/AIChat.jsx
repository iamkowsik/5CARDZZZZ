import React, { useState, useRef, useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';
import { getAIChatResponse } from '../utils/aiService';

export default function AIChat() {
  const { players, history, eliminationScore, guestName, roomId, isHost } = useGameState();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setLoading(true);

    try {
      const response = await getAIChatResponse(userMsg, {
        players,
        history,
        eliminationScore,
        guestName,
        chatHistory: messages.slice(-10)
      });
      
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I couldn't process that. Try again!" }]);
    }
    
    setLoading(false);
  };

  const quickQuestions = [
    'Who is winning?',
    'What should I do?',
    'Who will win?',
    'Target someone?'
  ];

  return (
    <div className="glass" style={{ padding: 0 }}>
      <h2 style={{ padding: '1rem 1.25rem 0.75rem', margin: 0, borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ color: 'var(--accent)' }}>🤖</span> AI Assistant
      </h2>
      
      {/* Messages */}
      <div style={{ 
        height: '300px', 
        overflowY: 'auto', 
        padding: '0.75rem 1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.625rem'
      }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1rem', fontSize: '0.85rem' }}>
            <p style={{ marginBottom: '0.5rem' }}>Ask me anything about the game!</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', justifyContent: 'center' }}>
              {quickQuestions.map(q => (
                <button
                  key={q}
                  onClick={() => { setInput(q); }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-full)',
                    padding: '0.375rem 0.75rem',
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        
        {messages.map((msg, i) => (
          <div 
            key={i}
            style={{
              alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              background: msg.role === 'user' ? 'var(--accent-muted)' : 'var(--bg-secondary)',
              border: `1px solid ${msg.role === 'user' ? 'var(--accent-glow)' : 'var(--border-subtle)'}`,
              borderRadius: 'var(--radius-lg)',
              padding: '0.625rem 0.875rem',
              fontSize: '0.85rem',
              lineHeight: '1.45',
              color: 'var(--text-primary)'
            }}
          >
            {msg.role === 'assistant' && <div style={{ fontSize: '0.7rem', color: 'var(--accent)', marginBottom: '0.25rem', fontWeight: 600 }}>🤖 AI</div>}
            {msg.content}
          </div>
        ))}
        
        {loading && (
          <div style={{ alignSelf: 'flex-start', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', padding: '0.625rem 0.875rem' }}>
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              <div style={{ width: '6px', height: '6px', background: 'var(--accent)', borderRadius: '50%', animation: 'bounce 1s infinite' }}></div>
              <div style={{ width: '6px', height: '6px', background: 'var(--accent)', borderRadius: '50%', animation: 'bounce 1s infinite 0.1s' }}></div>
              <div style={{ width: '6px', height: '6px', background: 'var(--accent)', borderRadius: '50%', animation: 'bounce 1s infinite 0.2s' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      {/* Input */}
      <div style={{ padding: '0.75rem 1rem 1rem', borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask AI..."
            disabled={loading}
            style={{ flex: 1, padding: '0.625rem 0.875rem', fontSize: '0.875rem' }}
          />
          <button 
            onClick={handleSend}
            disabled={loading || !input.trim()}
            style={{
              background: 'var(--gradient-accent)',
              color: 'var(--bg-deep)',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              padding: '0.625rem 1rem',
              fontWeight: 600,
              fontSize: '0.875rem',
              cursor: loading ? 'wait' : 'pointer'
            }}
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}