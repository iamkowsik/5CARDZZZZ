import React, { useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';

export default function HallOfFame() {
  const {
    hallOfFame,
    loadingHallOfFame,
    loadHallOfFame,
    syncStatsFromAllRooms,
    playSound,
    migrationDryRun,
    setMigrationDryRun,
    loadingMigration,
    runMigrationDryRun,
    executeMigration,
    rollbackStatsMigration
  } = useGameState();

  useEffect(() => {
    loadHallOfFame();
  }, [loadHallOfFame]);

  const handleSync = () => {
    playSound('click');
    syncStatsFromAllRooms();
  };

  const handleRunDryRun = () => {
    playSound('click');
    runMigrationDryRun();
  };

  const handleRollback = () => {
    playSound('click');
    if (window.confirm("Roll back playerStats to the pre-migration backup? Current data will be replaced by the backup.")) {
      rollbackStatsMigration();
    }
  };

  if (loadingHallOfFame) {
    return (
      <div className="glass">
        <h2>🏆 Hall of Fame</h2>
        <div className="empty-state">
          <div className="empty-state-icon">📡</div>
          <p>Loading stats from cloud...</p>
        </div>
      </div>
    );
  }

  if (!hallOfFame || hallOfFame.length === 0) {
    return (
      <div className="glass">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <h2 style={{ margin: 0 }}>🏆 Hall of Fame</h2>
          <button className="btn-primary" onClick={handleSync} style={{ padding: '8px 14px', fontSize: '0.85em', width: 'auto' }}>
            🔄 Sync Old Matches
          </button>
        </div>
        <div className="empty-state">
          <div className="empty-state-icon">🏆</div>
          <p>No cloud statistics recorded yet. Sync matches or finish a game to populate data!</p>
        </div>
      </div>
    );
  }

  const players = [...hallOfFame];
  const mostWins = [...players].sort((a, b) => (b.totalWins || 0) - (a.totalWins || 0))[0];
  const mostPoints = [...players].sort((a, b) => (b.totalPointsScored || 0) - (a.totalPointsScored || 0))[0];
  const hardest = [...players]
    .filter(p => (p.totalRoundsPlayed || 0) > 0)
    .sort((a, b) => parseFloat(a.avgPointsPerRound || 0) - parseFloat(b.avgPointsPerRound || 0))[0];
  const mostGames = [...players].sort((a, b) => (b.totalGamesPlayed || 0) - (a.totalGamesPlayed || 0))[0];

  const renderMedal = (player, icon, label, valString) => (
    <div 
      key={label}
      style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'rgba(0,0,0,0.3)', padding: '14px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)', marginBottom: '10px' }}
    >
      <div style={{ fontSize: '2em' }}>{icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '0.75em', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>
          {label}
        </div>
        <div style={{ fontWeight: 800, fontSize: '1.15em', color: 'var(--accent-primary)' }}>
          {player ? player.displayName : '—'}
        </div>
      </div>
      <div style={{ fontWeight: 800, fontSize: '1.3em', color: '#f8fafc' }}>
        {player ? valString : '—'}
      </div>
    </div>
  );

  return (
    <>
      {migrationDryRun && (
        <div className="glass" style={{ margin: '0 0 20px 0', border: '1px solid rgba(245,158,11,0.4)', background: 'rgba(245,158,11,0.06)' }}>
          <h3 style={{ color: '#fbbf24', marginTop: 0, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1em' }}>
            📋 Name Migration Dry-Run Report
          </h3>
          <p style={{ fontSize: '0.85em', color: 'var(--text-secondary)', marginBottom: '12px' }}>
            Calculated in-memory changes. The database has <strong>NOT</strong> been modified yet.
          </p>
          
          <div style={{ marginBottom: '12px' }}>
            <strong style={{ fontSize: '0.88em', color: '#fff' }}>👥 Spelling Merges Detected:</strong>
            {migrationDryRun.detectedMerges.length === 0 ? (
              <div style={{ fontSize: '0.82em', color: 'var(--text-muted)', marginTop: '4px' }}>No misspelled player variants detected in active stats.</div>
            ) : (
              <ul style={{ paddingLeft: '20px', fontSize: '0.85em', marginTop: '6px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {migrationDryRun.detectedMerges.map((m, idx) => (
                  <li key={idx}>
                    Merge <strong>{m.from}</strong> ({m.fromGames}G / {m.fromWins}W) into <strong>{m.to}</strong> ({m.toGames}G / {m.toWins}W)
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px', fontSize: '0.82em', background: 'rgba(0,0,0,0.25)', padding: '10px', borderRadius: '8px', marginBottom: '14px', color: 'var(--text-secondary)' }}>
            <div>Obsolete keys to delete: <strong style={{ color: '#ef4444' }}>{migrationDryRun.obsoleteToDelete.join(', ') || 'None'}</strong></div>
            <div>Canonical keys to write: <strong style={{ color: '#4ade80' }}>{migrationDryRun.canonicalToUpdate.join(', ')}</strong></div>
            <div>Original totals check: <strong>{migrationDryRun.originalTotalGames} games / {migrationDryRun.originalTotalWins} wins</strong></div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button 
              className="btn-primary" 
              onClick={() => { playSound('click'); executeMigration(); }} 
              style={{ padding: '8px 14px', fontSize: '0.85em', width: 'auto' }}
              disabled={loadingMigration}
            >
              🚀 Confirm & Execute Migration
            </button>
            <button 
              className="btn-secondary" 
              onClick={() => { playSound('click'); setMigrationDryRun(null); }} 
              style={{ padding: '8px 14px', fontSize: '0.85em', width: 'auto' }}
              disabled={loadingMigration}
            >
              ❌ Cancel
            </button>
          </div>
        </div>
      )}

      {loadingMigration && (
        <div className="glass" style={{ margin: '0 0 20px 0', textAlign: 'center', padding: '24px' }}>
          <div className="btn-loader" style={{ display: 'block', margin: '0 auto 12px auto', borderTopColor: 'var(--accent-primary)' }}></div>
          <strong style={{ color: 'var(--accent-primary)', fontSize: '0.9em' }}>Processing Database Migration...</strong>
        </div>
      )}

      <div className="glass" style={{ margin: '0 0 20px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
          <h2 style={{ margin: 0 }}>🏆 Hall of Fame</h2>
          <button 
            className="btn-primary" 
            onClick={handleSync} 
            style={{ padding: '8px 14px', fontSize: '0.85em', margin: 0, width: 'auto', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            🔄 Sync Old Matches
          </button>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9em', marginBottom: '12px' }}>
          All-time stats across every match ever played.
        </p>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', marginBottom: '4px' }}>
          <button className="btn-secondary btn-small" onClick={handleRunDryRun} disabled={loadingMigration} style={{ padding: '6px 12px', fontSize: '0.78em' }}>
            🧹 Run Name Migration Dry-Run
          </button>
          <button className="btn-danger btn-small" onClick={handleRollback} disabled={loadingMigration} style={{ padding: '6px 12px', fontSize: '0.78em', opacity: 0.8 }}>
            ⏪ Rollback Stats Migration
          </button>
        </div>
        
        <div id="statsContainer">
          {renderMedal(mostWins, '🥇', 'Most Wins', `${mostWins?.totalWins} W`)}
          {renderMedal(mostPoints, '💰', 'Highest Total Points', `${mostPoints?.totalPointsScored} pts`)}
          {renderMedal(hardest, '🛡️', 'Hardest Player (Lowest Avg)', `${hardest?.avgPointsPerRound} avg`)}
          {renderMedal(mostGames, '🎮', 'Most Games Played', `${mostGames?.totalGamesPlayed} games`)}
        </div>
      </div>

      <div className="glass">
        <h2>📊 Individual Records</h2>
        <div id="individualStatsContainer" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {players.map(p => {
            const winRate = p.totalGamesPlayed > 0 ? Math.round((p.totalWins / p.totalGamesPlayed) * 100) : 0;
            const barW = Math.min(100, winRate);
            const initial = p.displayName.charAt(0).toUpperCase();

            return (
              <div 
                key={p.id}
                style={{ background: 'rgba(0,0,0,0.25)', padding: '16px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--accent-gradient)', color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1em' }}>
                      {initial}
                    </div>
                    <strong style={{ fontSize: '1.05em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {p.displayName}
                      {p.currentStreak >= 2 && (
                        <span className="streak-badge">🔥 {p.currentStreak} streak</span>
                      )}
                    </strong>
                  </div>
                  <span style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', padding: '4px 10px', borderRadius: '8px', fontSize: '0.8em', fontWeight: 700 }}>
                    {p.totalWins}W / {p.totalGamesPlayed}G
                  </span>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '0.82em', textAlign: 'center' }}>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px', borderRadius: '8px' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Total Pts</div>
                    <strong>{p.totalPointsScored}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px', borderRadius: '8px' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Avg/Round</div>
                    <strong>{p.avgPointsPerRound}</strong>
                  </div>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: '8px', borderRadius: '8px' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Eliminations</div>
                    <strong style={{ color: '#ef4444' }}>{p.totalEliminations}</strong>
                  </div>
                </div>
                
                <div style={{ marginTop: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78em', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <span>Win Rate</span>
                    <span>{winRate}%</span>
                  </div>
                  <div style={{ background: 'rgba(0,0,0,0.4)', borderRadius: '4px', height: '6px' }}>
                    <div style={{ width: `${barW}%`, height: '100%', background: 'var(--accent-gradient)', borderRadius: '4px', transition: 'width 1s' }}></div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
