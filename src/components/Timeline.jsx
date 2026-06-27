import React, { useState } from 'react';
import { useGameState } from '../context/GameStateContext';

function EditableScore({ value, roundIndex, playerId }) {
  const { editRoundScore, roomId, isHost } = useGameState();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const canEdit = !roomId || isHost;

  const startEdit = () => {
    if (!canEdit) return;
    setDraft(String(value));
    setEditing(true);
  };

  const commit = () => {
    editRoundScore(roundIndex, playerId, draft);
    setEditing(false);
  };

  const handleKey = (e) => {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') setEditing(false);
  };

  if (editing) {
    return (
      <input
        type="number"
        value={draft}
        autoFocus
        min="0"
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={handleKey}
        style={{
          width: '52px',
          padding: '0.2rem 0.3rem',
          fontSize: '0.82rem',
          fontWeight: 700,
          textAlign: 'center',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--accent)',
          borderRadius: '6px',
          color: 'var(--accent)',
          outline: 'none',
        }}
      />
    );
  }

  return (
    <span
      onClick={startEdit}
      title={canEdit ? 'Click to edit' : ''}
      style={{
        color: 'var(--accent)',
        fontWeight: 700,
        fontSize: '0.88rem',
        cursor: canEdit ? 'pointer' : 'default',
        padding: '0.15rem 0.4rem',
        borderRadius: '6px',
        border: canEdit ? '1px dashed transparent' : 'none',
        transition: 'border-color 0.2s, background 0.2s',
        display: 'inline-block',
        minWidth: '28px',
        textAlign: 'center',
      }}
      onMouseEnter={e => { if (canEdit) { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'rgba(6,182,212,0.08)'; }}}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.background = 'transparent'; }}
    >
      +{value}
    </span>
  );
}

export default function Timeline() {
  const { history, players } = useGameState();

  if (history.length === 0) {
    return (
      <div className="glass">
        <h2>⏱️ Match Timeline</h2>
        <div className="empty-state">
          <div className="empty-state-icon">⏱️</div>
          <p>No rounds played yet.</p>
        </div>
      </div>
    );
  }

  const reversedHistory = [...history].reverse();

  return (
    <div className="glass">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>⏱️ Match Timeline</h2>
        <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
          Tap a score to edit
        </span>
      </div>
      <div id="history" style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '4px' }}>
        {reversedHistory.map((h, revIdx) => {
          const roundIndex = history.length - 1 - revIdx; // real index in history array
          return (
            <div
              key={h.round}
              style={{
                background: 'rgba(0,0,0,0.3)',
                padding: '14px',
                borderRadius: '14px',
                marginBottom: '10px',
                border: '1px solid rgba(255,255,255,0.05)'
              }}
            >
              <div style={{
                color: '#94a3b8',
                fontSize: '0.8rem',
                marginBottom: '10px',
                fontWeight: 700,
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                paddingBottom: '7px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span>Round {h.round}</span>
                <span style={{ fontWeight: 400, fontSize: '0.72rem' }}>{h.timestamp}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {players.map(p => {
                  const score = h.scores[p.id];
                  if (score === undefined) return null;
                  return (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <span>{p.avatar || '🎮'}</span>
                        {p.name}
                      </span>
                      <EditableScore
                        value={score}
                        roundIndex={roundIndex}
                        playerId={p.id}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
