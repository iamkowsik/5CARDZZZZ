import React, { useEffect, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { getAIAnalysis } from '../utils/aiService';

export default function AIPrediction({ analysis }) {
  const { players, history, eliminationScore, playSound } = useGameState();
  const [localAnalysis, setLocalAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  const activePlayers = players.filter(p => !p.eliminated);
  const sortedPlayers = [...activePlayers].sort((a, b) => a.score - b.score);

  // Use prop or fetch local analysis
  useEffect(() => {
    if (analysis) {
      setLocalAnalysis(analysis);
    }
  }, [analysis]);

  const handleRefresh = () => {
    setLoading(true);
    playSound('click');
    getAIAnalysis(players, history, eliminationScore)
      .then(result => {
        setLocalAnalysis(result);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  };

  if (activePlayers.length === 0) {
    return (
      <div className="glass">
        <h2>
          <span style={{ color: 'var(--accent)' }}>🧠</span> AI Predictions
        </h2>
        <div className="empty-state">
          <div className="empty-state-icon">👥</div>
          <p>No active players to analyze.</p>
        </div>
      </div>
    );
  }

  const winProb = localAnalysis?.winProbability || sortedPlayers.map(p => ({
    name: p.name,
    percent: Math.round(100 / (sortedPlayers.length + 1))
  }));

  return (
    <>
      <div className="glass" style={{ marginBottom: '1rem' }}>
        <h2>
          <span style={{ color: 'var(--accent)' }}>🧠</span> AI Predictions
        </h2>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
          {sortedPlayers.map((p, index) => {
            const probData = winProb.find(w => w.name === p.name);
            const percent = probData?.percent || Math.round(100 / (sortedPlayers.length + 1));
            const dist = eliminationScore - p.score;
            
            let statusColor = 'var(--success)';
            let statusText = 'Safe';
            if (dist <= 15) { statusColor = 'var(--danger)'; statusText = 'Critical'; }
            else if (dist <= 35) { statusColor = 'var(--warning)'; statusText = 'Danger'; }
            else if (dist <= 60) { statusColor = '#eab308'; statusText = 'Warning'; }

            return (
              <div 
                key={p.id}
                style={{ 
                  background: 'var(--bg-secondary)', 
                  padding: '0.875rem 1rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.125rem' }}>{p.avatar || '🎮'}</span>
                    <div>
                      <strong style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>{p.name}</strong>
                      <div style={{ color: statusColor, fontSize: '0.7rem', fontWeight: 600, textTransform: 'uppercase' }}>{statusText}</div>
                    </div>
                  </div>
                  
                  <div style={{ 
                    background: statusColor === 'var(--danger)' ? 'var(--danger-bg)' : 
                               statusColor === 'var(--warning)' ? 'var(--warning-bg)' : 'var(--success-bg)',
                    color: statusColor,
                    border: `1px solid ${statusColor}33`,
                    padding: '0.375rem 0.75rem', 
                    borderRadius: 'var(--radius-full)', 
                    fontWeight: 700, 
                    fontSize: '0.8rem',
                    minWidth: '60px',
                    textAlign: 'center'
                  }}>
                    {percent}%
                  </div>
                </div>

                {/* Progress bar */}
                <div style={{ marginTop: '0.625rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                    <span>{p.score} pts</span>
                    <span>{eliminationScore} pts</span>
                  </div>
                  <div style={{ height: '4px', background: 'var(--bg-card)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ 
                      height: '100%', 
                      width: `${Math.min(100, (p.score / eliminationScore) * 100)}%`,
                      background: statusColor,
                      borderRadius: '2px',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Analysis */}
      <div className="glass">
        <h2>
          <span style={{ color: 'var(--accent)' }}>📊</span> AI Analysis
        </h2>
        
        {loading ? (
          <div style={{ textAlign: 'center', padding: '1.5rem' }}>
            <div className="btn-loader" style={{ display: 'block', margin: '0 auto 1rem auto', borderTopColor: 'var(--accent)' }}></div>
            <p style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.85rem' }}>AI is analyzing...</p>
          </div>
        ) : localAnalysis ? (
          <div>
            {localAnalysis.prediction && (
              <div style={{ 
                fontStyle: 'italic', 
                background: 'var(--bg-secondary)', 
                borderLeft: '3px solid var(--accent)', 
                padding: '0.875rem 1rem', 
                borderRadius: 'var(--radius-md)', 
                marginBottom: '1rem', 
                lineHeight: '1.5', 
                color: 'var(--text-primary)',
                fontSize: '0.9rem'
              }}>
                💬 {localAnalysis.prediction}
              </div>
            )}
            
            {localAnalysis.strategy && (
              <div style={{ 
                background: 'var(--success-bg)', 
                border: '1px solid var(--success-border)',
                padding: '0.75rem 1rem', 
                borderRadius: 'var(--radius-md)', 
                marginBottom: '0.625rem',
                fontSize: '0.85rem',
                color: 'var(--success)'
              }}>
                👑 <strong>Leader:</strong> {localAnalysis.strategy}
              </div>
            )}
            
            {localAnalysis.underdog && (
              <div style={{ 
                background: 'var(--warning-bg)', 
                border: '1px solid var(--warning-border)',
                padding: '0.75rem 1rem', 
                borderRadius: 'var(--radius-md)', 
                marginBottom: '1rem',
                fontSize: '0.85rem',
                color: 'var(--warning)'
              }}>
                🔥 <strong>Underdog:</strong> {localAnalysis.underdog}
              </div>
            )}
            
            <button 
              className="btn-secondary btn-small" 
              onClick={handleRefresh}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem' }}
            >
              🔄 Refresh Analysis
            </button>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">🤖</div>
            <p style={{ marginBottom: '1rem', fontSize: '0.85rem' }}>Get AI-powered analysis and predictions.</p>
            <button 
              className="btn-primary" 
              onClick={handleRefresh}
              style={{ width: '100%', maxWidth: '240px', padding: '0.75rem' }}
            >
              Get AI Analysis
            </button>
          </div>
        )}
      </div>
    </>
  );
}