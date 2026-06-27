import React, { useState, useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';

export default function RoundInputs() {
  const {
    players,
    history,
    roomId,
    isHost,
    submitRound,
    undoRound,
    playSound
  } = useGameState();

  const [inputScores, setInputScores] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const activePlayers = players.filter(p => !p.eliminated);
  const isGuest = roomId && !isHost;

  useEffect(() => {
    const initial = {};
    activePlayers.forEach(p => {
      initial[p.id] = '';
    });
    setInputScores(initial);
  }, [players, history.length]);

  const handleScoreChange = (playerId, val) => {
    setInputScores(prev => ({
      ...prev,
      [playerId]: val
    }));
  };

  const handleQuickScore = (playerId, points) => {
    if (isGuest) return;
    const current = parseInt(inputScores[playerId]) || 0;
    setInputScores(prev => ({
      ...prev,
      [playerId]: current + points
    }));
    
    const soundMap = { 1: 'button1', 5: 'button5', 10: 'button10', 25: 'button25' };
    playSound(soundMap[points] || 'click');
  };

  const handleSubmit = async () => {
    if (isGuest) return;
    
    const roundScores = {};
    activePlayers.forEach(p => {
      roundScores[p.id] = parseInt(inputScores[p.id]) || 0;
    });

    setSubmitting(true);
    await submitRound(roundScores);
    setSubmitting(false);
  };

  if (activePlayers.length === 0) return null;

  return (
    <div className="glass">
      <h2>
        <span style={{ color: 'var(--accent)' }}>📝</span> Round Scores
      </h2>

      {isGuest && (
        <div style={{ 
          background: 'var(--warning-bg)', 
          border: '1px solid var(--warning-border)', 
          borderRadius: 'var(--radius-md)', 
          padding: '0.625rem 0.875rem', 
          marginBottom: '0.75rem', 
          textAlign: 'center', 
          color: 'var(--warning)', 
          fontWeight: 600, 
          fontSize: '0.8rem' 
        }}>
          👁️ View Only — Host controls scores
        </div>
      )}

      <div className="round-inputs">
        {activePlayers.map(p => (
          <div key={p.id} className="input-row">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.9rem' }}>{p.name}</span>
                <span style={{ fontSize: '1.125rem' }}>{p.avatar || '🎮'}</span>
              </div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
              {/* Direct-type score badge */}
              <input
                id={`score-input-${p.id}`}
                type="number"
                value={inputScores[p.id] ?? ''}
                onChange={(e) => handleScoreChange(p.id, e.target.value)}
                disabled={isGuest}
                placeholder="0"
                min="0"
                style={{
                  width: '3.75rem',
                  height: '2.5rem',
                  textAlign: 'center',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  background: (parseInt(inputScores[p.id]) || 0) > 0
                    ? 'rgba(6,182,212,0.12)'
                    : 'var(--bg-card)',
                  border: (parseInt(inputScores[p.id]) || 0) > 0
                    ? '1.5px solid var(--accent)'
                    : '1px dashed var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  color: (parseInt(inputScores[p.id]) || 0) > 0
                    ? 'var(--accent)'
                    : 'var(--text-muted)',
                  outline: 'none',
                  cursor: isGuest ? 'not-allowed' : 'text',
                  opacity: isGuest ? 0.4 : 1,
                  transition: 'all 0.2s',
                  MozAppearance: 'textfield',
                }}
              />

              <button 
                disabled={isGuest}
                className="quick-score-btn"
                onClick={() => handleQuickScore(p.id, 1)}
              >
                +1
              </button>
              <button 
                disabled={isGuest}
                className="quick-score-btn"
                onClick={() => handleQuickScore(p.id, 5)}
              >
                +5
              </button>
              <button 
                disabled={isGuest}
                className="quick-score-btn"
                onClick={() => handleQuickScore(p.id, 10)}
              >
                +10
              </button>
              <button 
                disabled={isGuest}
                className="quick-score-btn"
                onClick={() => handleQuickScore(p.id, 25)}
              >
                +25
              </button>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '0.625rem', marginTop: '1rem' }}>
        <button 
          className={`btn-primary ${submitting ? 'loading' : ''}`}
          disabled={isGuest || submitting}
          onClick={handleSubmit}
          style={{ flex: 2, padding: '0.875rem', fontSize: '0.9rem' }}
        >
          <span className="btn-text">Submit Round</span>
          <div className="btn-loader"></div>
        </button>
        <button 
          className="btn-secondary" 
          disabled={isGuest || history.length === 0}
          onClick={undoRound}
          style={{ flex: 1, padding: '0.875rem', fontSize: '0.9rem' }}
        >
          ↩️ Undo
        </button>
      </div>
    </div>
  );
}