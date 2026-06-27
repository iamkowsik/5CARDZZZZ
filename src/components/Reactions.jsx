import React, { useState } from 'react';
import { useGameState } from '../context/GameStateContext';

export function ReactionSelector() {
  const { roomId, gameActive, sendReaction, playSound } = useGameState();
  const [expanded, setExpanded] = useState(false);

  if (!roomId && !gameActive) return null;

  const handleReact = (emoji) => {
    sendReaction(emoji);
    playSound('click');
    setExpanded(false);
  };

  const reactionEmojis = ['👏', '🔥', '💀', '😂', '😬', '👑', '🎉', '😤'];

  return (
    <>
      {/* Fixed floating reaction tray */}
      <div
        style={{
          position: 'fixed',
          bottom: '1.25rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 700,
          display: 'flex',
          alignItems: 'center',
          gap: '0',
          pointerEvents: 'auto',
        }}
      >
        {/* Emoji pills — slide in when expanded */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.25rem',
            background: 'var(--bg-card)',
            border: '1px solid var(--glass-border)',
            borderRadius: expanded ? 'var(--radius-full)' : '0',
            padding: expanded ? '0.375rem 0.75rem' : '0',
            maxWidth: expanded ? '360px' : '0',
            overflow: 'hidden',
            opacity: expanded ? 1 : 0,
            transition: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
            boxShadow: 'var(--shadow-lg)',
            marginRight: expanded ? '0.4rem' : '0',
            pointerEvents: expanded ? 'auto' : 'none',
          }}
        >
          {reactionEmojis.map(emoji => (
            <button
              key={emoji}
              onClick={() => handleReact(emoji)}
              title={emoji}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '1.45rem',
                cursor: 'pointer',
                padding: '0.125rem 0.25rem',
                borderRadius: '6px',
                transition: 'transform 0.15s ease',
                lineHeight: 1,
                flexShrink: 0,
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.3)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Toggle button */}
        <button
          onClick={() => setExpanded(prev => !prev)}
          title="Reactions"
          style={{
            width: '2.75rem',
            height: '2.75rem',
            borderRadius: '50%',
            background: expanded ? 'var(--accent)' : 'var(--bg-card)',
            border: '1px solid var(--glass-border)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: expanded ? '1rem' : '1.3rem',
            transition: 'all 0.25s ease',
            color: expanded ? 'var(--bg-deep)' : 'inherit',
            flexShrink: 0,
          }}
          onMouseEnter={e => { if (!expanded) e.currentTarget.style.transform = 'scale(1.1)'; }}
          onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          {expanded ? '✕' : '😊'}
        </button>
      </div>
    </>
  );
}

export function ReactionFloatingOverlay() {
  const { reactions } = useGameState();

  return (
    <>
      {reactions.map(r => (
        <div
          key={r.id}
          className="floating-reaction"
          style={{ left: `${r.left}%`, bottom: '5rem' }}
        >
          {r.emoji}
        </div>
      ))}
    </>
  );
}