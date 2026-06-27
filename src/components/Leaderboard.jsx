import React, { useState, useRef, useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';

/* ── Inline quick-add popover shown when a score cell is tapped ── */
function ScorePopover({ player, onClose, anchorRect }) {
  const { submitRound, playSound, isHost, roomId, players } = useGameState();
  const [pts, setPts] = useState('');
  const inputRef = useRef(null);
  const isGuest = roomId && !isHost;

  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleAdd = (val) => {
    const amount = parseInt(val || pts);
    if (!amount || amount <= 0 || isGuest) return;
    // Build a single-player round
    const roundScores = {};
    players.forEach(p => { roundScores[p.id] = 0; });
    roundScores[player.id] = amount;
    submitRound(roundScores);
    onClose();
  };

  // position the popover above or below the anchor
  const top = anchorRect
    ? anchorRect.top > 250
      ? anchorRect.top - 130
      : anchorRect.bottom + 8
    : 0;

  return (
    <>
      {/* backdrop */}
      <div onClick={onClose} style={{
        position: 'fixed', inset: 0, zIndex: 800, background: 'rgba(0,0,0,0.25)',
      }} />
      <div style={{
        position: 'fixed',
        top: `${top}px`,
        left: `${Math.max(8, (anchorRect?.left || 100) - 60)}px`,
        zIndex: 801,
        background: 'var(--bg-card)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-lg)',
        padding: '0.75rem',
        boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
        minWidth: '200px',
        animation: 'chatSlideUp 0.2s ease',
      }}>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', marginBottom: '0.5rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Add points → {player.avatar || '🎮'} {player.name}
        </div>

        {/* Quick buttons */}
        <div style={{ display: 'flex', gap: '0.3rem', marginBottom: '0.5rem' }}>
          {[1, 5, 10, 25].map(v => (
            <button
              key={v}
              className="quick-score-btn"
              disabled={isGuest}
              onClick={() => { playSound(`button${v}`); handleAdd(v); }}
              style={{ flex: 1, fontSize: '0.85rem', padding: '0.5rem 0' }}
            >
              +{v}
            </button>
          ))}
        </div>

        {/* Custom input */}
        <div style={{ display: 'flex', gap: '0.3rem' }}>
          <input
            ref={inputRef}
            type="number"
            min="0"
            placeholder="Custom..."
            value={pts}
            onChange={e => setPts(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleAdd()}
            style={{
              flex: 1, padding: '0.45rem 0.6rem', fontSize: '0.85rem',
              background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)',
              outline: 'none', textAlign: 'center',
            }}
          />
          <button
            className="btn-primary btn-small"
            disabled={isGuest || !pts}
            onClick={() => handleAdd()}
            style={{ padding: '0.45rem 0.75rem', width: 'auto', fontSize: '0.8rem' }}
          >
            ✓
          </button>
        </div>
      </div>
    </>
  );
}

export default function Leaderboard() {
  const { 
    players, 
    history, 
    eliminationScore, 
    gameActive,
    isHost, 
    roomId, 
    addPlayer, 
    playSound, 
    hallOfFame 
  } = useGameState();

  const [showAddForm, setShowAddForm] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🎮');
  const [popover, setPopover] = useState(null); // { player, rect }

  const emojis = ['🎮', '🦁', '🐯', '🐺', '🦊', '🐻', '🐸', '🐲', '👽', '🤖', '😈', '💀'];
  const isGuest = roomId && !isHost;

  const handleAdd = () => {
    if (!nameInput.trim()) return;
    addPlayer(nameInput.trim(), selectedEmoji);
    setNameInput('');
    setShowAddForm(false);
  };

  const handleScoreTap = (player, e) => {
    if (!gameActive || player.eliminated || isGuest) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setPopover({ player, rect });
  };

  const sorted = [...players]
    .map((p, idx) => ({ ...p, originalIdx: idx }))
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      return a.originalIdx - b.originalIdx;
    });

  const hasHistory = history.length > 0;
  let prevScores = [];
  if (hasHistory) {
    prevScores = players.map((pl, idx) => {
      const prevScore = (pl.roundScores || []).slice(0, -1).reduce((sum, s) => sum + s, 0);
      return { id: pl.id, score: prevScore, idx };
    }).sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      return a.idx - b.idx;
    });
  }

  return (
    <div className="glass" style={{ margin: '0 0 1rem 0', padding: 0 }}>
      <h2 style={{ padding: '1rem 1.25rem 0.75rem', margin: 0, borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ color: 'var(--accent)' }}>🏆</span> Leaderboard
        {gameActive && !isGuest && (
          <span style={{ marginLeft: 'auto', fontSize: '0.6rem', color: 'var(--text-tertiary)', fontStyle: 'italic', fontWeight: 400 }}>
            Tap score to add points
          </span>
        )}
      </h2>
      <div style={{ margin: 0, borderRadius: '0 0 var(--radius-xl) var(--radius-xl)' }}>
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Score</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p, index) => {
              const isEliminated = p.eliminated;
              const isDanger = (eliminationScore - p.score) <= 15 && !isEliminated;
              const rankBadge = isEliminated ? '💀' : `#${index + 1}`;
              const avatar = p.avatar || '🎮';

              let arrowHtml = null;
              if (hasHistory && !isEliminated) {
                const prevRankIndex = prevScores.findIndex(x => x.id === p.id);
                const rankChange = prevRankIndex - index;
                if (rankChange > 0) {
                  arrowHtml = <span className="arrow-up">▲</span>;
                } else if (rankChange < 0) {
                  arrowHtml = <span className="arrow-down">▼</span>;
                } else {
                  arrowHtml = <span className="arrow-neutral">—</span>;
                }
              }

              const dist = eliminationScore - p.score;
              let rowBg = 'transparent';
              let scoreColor = 'var(--success)';
              let badgeBg = 'var(--success-bg)';
              let badgeColor = 'var(--success)';

              if (!isEliminated) {
                if (dist <= 15) {
                  rowBg = 'var(--danger-bg)';
                  scoreColor = 'var(--danger)';
                  badgeBg = 'var(--danger-bg)';
                  badgeColor = 'var(--danger)';
                } else if (dist <= 35) {
                  rowBg = 'var(--warning-bg)';
                  scoreColor = 'var(--warning)';
                  badgeBg = 'var(--warning-bg)';
                  badgeColor = 'var(--warning)';
                } else if (dist <= 60) {
                  rowBg = 'rgba(234, 179, 8, 0.08)';
                  scoreColor = '#eab308';
                  badgeBg = 'rgba(234, 179, 8, 0.12)';
                  badgeColor = '#eab308';
                }
              } else {
                scoreColor = 'var(--text-muted)';
                badgeBg = 'var(--bg-secondary)';
                badgeColor = 'var(--text-muted)';
              }

              const canTapScore = gameActive && !isEliminated && !isGuest;

              return (
                <tr 
                  key={p.id}
                  className={isEliminated ? 'eliminated' : ''} 
                  style={{ 
                    backgroundColor: rowBg, 
                    borderLeft: isDanger ? '3px solid var(--danger)' : '', 
                    transition: 'all 0.2s ease' 
                  }}
                >
                  <td style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--accent)' }}>{rankBadge}</td>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                      <span style={{ fontSize: '1.125rem' }}>{avatar}</span>
                      <span>{p.name}</span>
                      {arrowHtml}
                    </div>
                  </td>
                  <td
                    onClick={(e) => handleScoreTap(p, e)}
                    style={{
                      fontWeight: 700,
                      fontSize: '1rem',
                      color: scoreColor,
                      cursor: canTapScore ? 'pointer' : 'default',
                      borderRadius: '6px',
                      transition: 'background 0.15s',
                      position: 'relative',
                    }}
                    title={canTapScore ? 'Tap to add points' : ''}
                    onMouseEnter={e => { if (canTapScore) e.currentTarget.style.background = 'rgba(6,182,212,0.1)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    {p.score}
                    {canTapScore && (
                      <span style={{
                        marginLeft: '4px',
                        fontSize: '0.55rem',
                        opacity: 0.45,
                        verticalAlign: 'super',
                      }}>＋</span>
                    )}
                  </td>
                  <td>
                    <span 
                      style={{ 
                        background: badgeBg, 
                        color: badgeColor,
                        padding: '0.25rem 0.5rem', 
                        borderRadius: '6px', 
                        fontSize: '0.7rem', 
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      {isEliminated ? 'OUT' : 'IN'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Score popover */}
      {popover && (
        <ScorePopover
          player={popover.player}
          anchorRect={popover.rect}
          onClose={() => setPopover(null)}
        />
      )}

      {!showAddForm ? (
        (!roomId || isHost) && (
          <div style={{ padding: '0.75rem 1rem', textAlign: 'center', borderTop: '1px solid var(--border-subtle)' }}>
            <button 
              className="btn-secondary btn-small" 
              onClick={() => { setShowAddForm(true); playSound('click'); }}
              style={{ fontSize: '0.8rem', padding: '6px 12px', width: 'auto' }}
            >
              ➕ Add Player Mid-Game
            </button>
          </div>
        )
      ) : (
        <div style={{ padding: '1rem', borderTop: '1px solid var(--border-subtle)', background: 'rgba(0,0,0,0.1)' }}>
          <h4 style={{ fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--accent-primary)' }}>➕ Add Player Mid-Game</h4>
          
          <div style={{ marginBottom: '0.5rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
              {emojis.map(emoji => (
                <span 
                  key={emoji}
                  onClick={() => { setSelectedEmoji(emoji); playSound('click'); }}
                  style={{ 
                    cursor: 'pointer', 
                    fontSize: '1.1rem', 
                    padding: '2px', 
                    borderRadius: '4px',
                    background: selectedEmoji === emoji ? 'var(--accent-muted)' : 'transparent',
                    border: selectedEmoji === emoji ? '1px solid var(--accent)' : '1px solid transparent',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {emoji}
                </span>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input 
              type="text" 
              placeholder="Player name..." 
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              style={{ flex: 1, padding: '0.5rem', fontSize: '0.85rem' }}
            />
            <button className="btn-primary btn-small" onClick={handleAdd} style={{ padding: '0.5rem 1rem', width: 'auto' }}>Add</button>
            <button className="btn-secondary btn-small" onClick={() => { setShowAddForm(false); playSound('click'); }} style={{ padding: '0.5rem', width: 'auto' }}>✕</button>
          </div>

          {/* Quick Add Existing Players */}
          {(() => {
            const existingNames = players.map(p => p.name.toLowerCase());
            const suggestPlayers = hallOfFame ? hallOfFame.filter(p => !existingNames.includes(p.displayName.toLowerCase())) : [];
            if (suggestPlayers.length === 0) return null;
            return (
              <div style={{ marginTop: '0.75rem' }}>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-tertiary)', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Quick Add:</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                  {suggestPlayers.map(p => (
                    <button 
                      key={p.id}
                      className="btn-secondary"
                      onClick={() => {
                        addPlayer(p.displayName, '🎮');
                        playSound('click');
                        setShowAddForm(false);
                      }}
                      style={{ padding: '2px 8px', fontSize: '0.725rem', borderRadius: '6px', margin: 0, textTransform: 'none', width: 'auto' }}
                    >
                      ➕ {p.displayName}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}