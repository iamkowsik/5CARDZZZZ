import React, { useEffect, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { db } from '../firebase';
import { collection, getDocs } from 'firebase/firestore';

export default function MatchReport() {
  const { players, history, eliminationScore } = useGameState();
  const [historicLeaders, setHistoricLeaders] = useState([]);
  const [historicAverages, setHistoricAverages] = useState([]);
  const [loadingHistoric, setLoadingHistoric] = useState(false);

  const roundsPlayed = history.length;
  const activePlayers = players.filter(p => !p.eliminated);

  useEffect(() => {
    async function loadHistoricReport() {
      setLoadingHistoric(true);
      try {
        const snap = await getDocs(collection(db, 'playerStats'));
        if (snap.empty) {
          setHistoricLeaders([]);
          setHistoricAverages([]);
          return;
        }

        const list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        
        const sortedWins = [...list].sort((a, b) => (b.totalWins || 0) - (a.totalWins || 0)).slice(0, 3);
        setHistoricLeaders(sortedWins);

        const sortedAverages = [...list]
          .filter(p => p.totalRoundsPlayed > 0)
          .sort((a, b) => parseFloat(a.avgPointsPerRound || 0) - parseFloat(b.avgPointsPerRound || 0))
          .slice(0, 3);
        setHistoricAverages(sortedAverages);

      } catch (e) {
        console.error('[REPORT HISTORY] Error loading:', e);
      } finally {
        setLoadingHistoric(false);
      }
    }
    loadHistoricReport();
  }, [players, history]);

  if (roundsPlayed < 1) {
    return (
      <div className="glass">
        <h2>📊 Game Report</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginBottom: '16px' }}>
          Comprehensive analysis of the current match, MVP tracking, and player prediction stats.
        </p>
        <div className="empty-state">
          <div className="empty-state-icon">🔮</div>
          <p>Play at least 1 round to generate the match report.</p>
        </div>
      </div>
    );
  }

  // Calculate MVP for each round
  const roundMVPs = [];
  for (let r = 1; r <= roundsPlayed; r++) {
    let bestAvg = Infinity;
    let bestPlayer = null;
    
    players.forEach(p => {
      const scoresUpToR = (p.roundScores || []).slice(0, r);
      if (scoresUpToR.length === r) {
        const sum = scoresUpToR.reduce((a, b) => a + b, 0);
        const avg = sum / r;
        
        if (sum <= eliminationScore) {
          if (avg < bestAvg) {
            bestAvg = avg;
            bestPlayer = p;
          }
        }
      }
    });
    
    if (bestPlayer) {
      roundMVPs.push({
        round: r,
        playerName: bestPlayer.name,
        avatar: bestPlayer.avatar || '🎮',
        avg: bestAvg.toFixed(1),
        total: (bestPlayer.roundScores || []).slice(0, r).reduce((a, b) => a + b, 0)
      });
    }
  }

  const currentMVP = roundMVPs[roundMVPs.length - 1];

  const sorted = [...activePlayers].sort((a, b) => a.score - b.score);
  const leader = sorted[0];
  const loser = sorted[sorted.length - 1];
  const distLeader = eliminationScore - leader.score;
  const distLoser = loser ? eliminationScore - loser.score : 0;

  return (
    <>
      <div className="glass" style={{ margin: '0 0 20px 0' }}>
        <h2 style={{ color: 'var(--accent-primary)', margin: 0, marginBottom: '8px' }}>📊 Game Report</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginBottom: '16px' }}>
          Comprehensive analysis of the current match, MVP tracking, and player prediction stats.
        </p>

        {/* A. MVP Notification Banner */}
        {currentMVP && (
          <div style={{ background: 'linear-gradient(135deg, rgba(251,191,36,0.15), rgba(245,158,11,0.15))', border: '1px solid rgba(251,191,36,0.4)', padding: '16px', borderRadius: '12px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ fontSize: '2.2em' }}>🏆</div>
            <div>
              <div style={{ fontSize: '0.8em', color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px' }}>
                Current Match MVP
              </div>
              <div style={{ fontSize: '1.15em', fontWeight: 800, color: '#fff', marginTop: '2px' }}>
                {currentMVP.avatar} {currentMVP.playerName}
              </div>
              <div style={{ fontSize: '0.85em', color: 'var(--text-muted)', marginTop: '2px' }}>
                Maintained the lowest average score of <strong>{currentMVP.avg} pts/round</strong>!
              </div>
            </div>
          </div>
        )}

        {/* B. Win & Elimination Predictions */}
        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', padding: '16px', borderRadius: '12px', marginBottom: '16px' }}>
          <h4 style={{ color: '#fbbf24', marginTop: 0, marginBottom: '10px', fontSize: '1.05em' }}>🔮 Win & Elimination Predictions</h4>
          <p style={{ margin: '0 0 10px 0', fontSize: '0.92em', lineHeight: 1.4, color: 'var(--text-main)' }}>
            <strong>{leader.name}</strong> is currently most probable to win the match with the lowest score of <strong>{leader.score}</strong> ({distLeader} pts away from elimination).
          </p>
          {loser && loser.id !== leader.id && (
            <p style={{ margin: 0, fontSize: '0.92em', lineHeight: 1.4, color: 'var(--text-main)' }}>
              <strong>{loser.name}</strong> is in maximum danger of elimination with <strong>{loser.score}</strong> ({distLoser} pts left before being knocked out).
            </p>
          )}
        </div>

        {/* C. Round MVP Timeline */}
        <div style={{ marginBottom: '16px' }}>
          <h4 style={{ color: 'var(--accent-primary)', marginTop: 0, marginBottom: '10px', fontSize: '1.05em' }}>🏅 Round MVP Timeline</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {roundMVPs.map(mvp => (
              <div 
                key={mvp.round}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.25)', padding: '10px 14px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}
              >
                <span style={{ fontWeight: 700, color: 'var(--text-muted)' }}>Round {mvp.round} MVP</span>
                <span style={{ fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {mvp.avatar} {mvp.playerName}
                </span>
                <span style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8em', fontWeight: 700 }}>
                  Avg: {mvp.avg}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* D. Consistency Variance breakdown */}
        <div>
          <h4 style={{ color: 'var(--accent-primary)', marginTop: 0, marginBottom: '10px', fontSize: '1.05em' }}>📈 Current Match Statistics</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {activePlayers.map(p => {
              const sum = (p.roundScores || []).reduce((a, b) => a + b, 0);
              const avg = sum / roundsPlayed;
              const diffSq = (p.roundScores || []).map(score => Math.pow(score - avg, 2));
              const variance = diffSq.reduce((a, b) => a + b, 0) / roundsPlayed;
              const stdDev = Math.sqrt(variance).toFixed(1);

              return (
                <div 
                  key={p.id}
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', padding: '12px', borderRadius: '10px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <strong style={{ color: '#fff' }}>
                      <span style={{ marginRight: '6px' }}>{p.avatar || '🎮'}</span>
                      {p.name}
                    </strong>
                    <span style={{ fontSize: '0.85em', color: 'var(--text-muted)' }}>
                      Score: <strong style={{ color: '#4ade80' }}>{p.score}</strong>
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.82em', color: 'var(--text-muted)' }}>
                    <div>Average score per round: <strong style={{ color: '#fff' }}>{avg.toFixed(1)}</strong></div>
                    <div>Consistency variance: <strong style={{ color: '#fff' }}>±{stdDev}</strong> (lower is better)</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* E. Historic Cloud Performance Summary */}
      <div className="glass" style={{ margin: '0 0 20px 0' }}>
        <h2 style={{ color: 'var(--accent-primary)' }}>📜 Historic Performance Summary</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginBottom: '16px' }}>
          All-time analysis across all previous games recorded in the cloud.
        </p>

        {loadingHistoric ? (
          <div className="empty-state">
            <div className="empty-state-icon">📡</div>
            <p>Loading historic data...</p>
          </div>
        ) : historicLeaders.length === 0 ? (
          <div className="empty-state">
            <p>No historic cloud records yet.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontWeight: 700, color: '#fbbf24', fontSize: '1em', marginBottom: '8px' }}>🥇 Historic Cloud Leaders</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
                {historicLeaders.map((p, idx) => (
                  <div 
                    key={p.id}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.25)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}
                  >
                    <span>#{idx + 1} <strong>{p.displayName}</strong></span>
                    <span style={{ color: '#4ade80', fontWeight: 700 }}>{p.totalWins} Wins / {p.totalGamesPlayed} Games</span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.02)', padding: '12px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontWeight: 700, color: '#3b82f6', fontSize: '1em', marginBottom: '8px' }}>📈 Historic All-Time Averages</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '8px' }}>
                {historicAverages.map(p => (
                  <div 
                    key={p.id}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.25)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}
                  >
                    <span><strong>{p.displayName}</strong></span>
                    <span style={{ color: '#3b82f6', fontWeight: 700 }}>{p.avgPointsPerRound} avg/round</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
