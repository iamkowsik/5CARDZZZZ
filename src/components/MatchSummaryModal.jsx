import React from 'react';
import { useGameState } from '../context/GameStateContext';

export default function MatchSummaryModal() {
  const {
    showSummaryModal,
    setShowSummaryModal,
    matchSummaryData,
    roomId,
    isHost,
    rematch,
    resetGame,
    playSound
  } = useGameState();

  if (!showSummaryModal || !matchSummaryData) return null;

  const isGuest = roomId && !isHost;

  const handleClose = () => {
    setShowSummaryModal(false);
    playSound('click');
  };

  const handleRematch = () => {
    if (isGuest) return;
    rematch();
  };

  const handleNewGame = () => {
    if (isGuest) return;
    if (window.confirm("Start a new game?")) {
      resetGame();
    }
  };

  return (
    <div className="modal active" id="matchSummaryModal">
      <div className="modal-content" style={{ textAlign: 'left', padding: '32px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ fontSize: '3em', marginBottom: '8px' }}>{matchSummaryData.winnerAvatar}</div>
          <h2 style={{ fontSize: '1.6em', color: 'var(--accent-primary)', marginBottom: '4px', textAlign: 'center', fontFamily: "'Playfair Display', serif" }}>
            👑 {matchSummaryData.winnerName} Wins!
          </h2>
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '1.05em' }}>
            Survived with only <strong style={{ color: 'var(--text-main)' }}>{matchSummaryData.winnerScore} pts</strong> — lowest score wins!
          </p>
        </div>

        <div className="summary-stat">
          <div className="summary-stat-icon">🏅</div>
          <div style={{ flex: 1 }}>
            <div className="summary-stat-label">MVP — Safest Player</div>
            <div className="summary-stat-value">{matchSummaryData.mvpName}</div>
          </div>
          <div style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontSize: '0.85em' }}>
            {matchSummaryData.mvpAvg} avg
          </div>
        </div>

        <div className="summary-stat">
          <div className="summary-stat-icon">💥</div>
          <div style={{ flex: 1 }}>
            <div className="summary-stat-label">Wildest Round</div>
            <div className="summary-stat-value">Round {matchSummaryData.bestRound || '—'}</div>
          </div>
          <div style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontSize: '0.85em' }}>
            {matchSummaryData.bestRoundTotal} total pts
          </div>
        </div>

        <div className="summary-stat">
          <div className="summary-stat-icon">⚔️</div>
          <div style={{ flex: 1 }}>
            <div className="summary-stat-label">Rounds Played</div>
            <div className="summary-stat-value">{matchSummaryData.roundsPlayed} rounds</div>
          </div>
        </div>

        <div className="summary-stat">
          <div className="summary-stat-icon">💀</div>
          <div style={{ flex: 1 }}>
            <div className="summary-stat-label">Players Eliminated</div>
            <div className="summary-stat-value">{matchSummaryData.elimCount} of {matchSummaryData.totalCount}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
          {!isGuest && (
            <button 
              className="btn-primary" 
              onClick={handleRematch} 
              style={{ width: '100%', fontSize: '1.05em' }}
            >
              🔄 Rematch — Same Players
            </button>
          )}
          <button 
            className="btn-secondary" 
            onClick={handleClose} 
            style={{ width: '100%' }}
          >
            📈 View Charts
          </button>
          {!isGuest && (
            <button 
              className="btn-danger" 
              onClick={handleNewGame} 
              style={{ width: '100%' }}
            >
              ♻️ New Game
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
