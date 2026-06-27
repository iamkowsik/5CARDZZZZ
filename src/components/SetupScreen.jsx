import React, { useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { ReactionSelector } from './Reactions';

export default function SetupScreen() {
  const {
    players,
    roomId,
    isHost,
    addPlayer,
    deletePlayer,
    startGame,
    createRoom,
    joinRoom,
    playSound,
    hallOfFame
  } = useGameState();

  const [nameInput, setNameInput] = useState('');
  const [elimScoreInput, setElimScoreInput] = useState(100);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🎮');

  const emojis = ['🎮', '🦁', '🐯', '🐺', '🦊', '🐻', '🐸', '🐲', '👽', '🤖', '😈', '💀'];

  const handleAddPlayer = () => {
    if (!nameInput.trim()) return;
    addPlayer(nameInput.trim(), selectedEmoji);
    setNameInput('');
  };

  const handleStartGame = () => {
    startGame(elimScoreInput);
  };

  const handleJoinRoom = () => {
    if (!joinCodeInput.trim()) return;
    joinRoom(joinCodeInput.trim());
  };

  if (roomId && !isHost) {
    return (
      <div style={{ marginTop: '1.5rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '2.25rem', marginBottom: '0.25rem' }}>5Cardzz</h1>
          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem' }}>Multiplayer Card Game Tracker</p>
        </div>
        
        <div className="glass" style={{ textAlign: 'center', padding: '1.75rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>⏳</div>
          <h3 style={{ fontSize: '1.125rem', marginBottom: '0.375rem', color: 'var(--text-primary)' }}>
            Waiting for host...
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
            Room: <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{roomId}</span>
          </p>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Game starts soon.
          </p>
        </div>
        <ReactionSelector />
      </div>
    );
  }

  return (
    <div style={{ marginTop: '1.5rem' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <h1>5Cardzz</h1>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: '0.25rem' }}>Multiplayer Card Game Tracker</p>
      </div>

      {/* Game Setup */}
      <div className="glass">
        <h2>
          <span style={{ color: 'var(--accent)' }}>⚙️</span> Game Setup
        </h2>
        
        {/* Emoji Picker */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.375rem' }}>
            Choose Avatar
          </label>
          <div className="emoji-picker-row">
            {emojis.map(emoji => (
              <span 
                key={emoji}
                className={`emoji-opt ${selectedEmoji === emoji ? 'selected' : ''}`}
                onClick={() => { setSelectedEmoji(emoji); playSound('click'); }}
              >
                {emoji}
              </span>
            ))}
          </div>
        </div>

        {/* Add Player */}
        <div className="input-group" style={{ marginBottom: '1rem' }}>
          <input 
            type="text" 
            placeholder="Enter player name..." 
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer()}
            style={{ flex: 1 }}
          />
          <button className="btn-primary" onClick={handleAddPlayer} style={{ padding: '0.875rem 1rem' }}>
            Add
          </button>
        </div>

        {/* Quick Add Existing Players from DB */}
        {(() => {
          const existingNames = players.map(p => p.name.toLowerCase());
          const suggestPlayers = hallOfFame ? hallOfFame.filter(p => !existingNames.includes(p.displayName.toLowerCase())) : [];
          if (suggestPlayers.length === 0) return null;
          return (
            <div style={{ marginBottom: '1.25rem', borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem' }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                👥 Quick Add Players
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem' }}>
                {suggestPlayers.map(p => (
                  <button 
                    key={p.id}
                    className="btn-secondary btn-small"
                    onClick={() => {
                      addPlayer(p.displayName, '🎮');
                      playSound('click');
                    }}
                    style={{ padding: '4px 10px', fontSize: '0.75rem', borderRadius: '8px', margin: 0, textTransform: 'none', width: 'auto' }}
                  >
                    ➕ {p.displayName}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Elimination Score */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.75rem',
          background: 'var(--bg-secondary)', 
          padding: '0.75rem 1rem', 
          borderRadius: 'var(--radius-md)', 
          border: '1px solid var(--border-subtle)',
          marginBottom: '1rem'
        }}>
          <label style={{ color: 'var(--text-primary)', fontWeight: 600, flex: 1, fontSize: '0.85rem' }}>
            Target Elimination Score
          </label>
          <input 
            type="number" 
            value={elimScoreInput}
            onChange={(e) => setElimScoreInput(Math.max(10, parseInt(e.target.value) || 0))}
            min="10" 
            max="1000" 
            style={{ width: '70px', textAlign: 'center', padding: '0.5rem' }}
          />
        </div>

        {/* Players List */}
        <div>
          {players.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">👥</div>
              <p>Add at least 2 players to start!</p>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginBottom: '0.75rem' }}>
                {players.map(p => (
                  <div 
                    key={p.id}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '0.375rem', 
                      background: 'var(--bg-secondary)', 
                      padding: '0.375rem 0.625rem', 
                      borderRadius: 'var(--radius-md)', 
                      border: '1px solid var(--border-subtle)'
                    }}
                  >
                    <span style={{ fontSize: '1.125rem' }}>{p.avatar || '🎮'}</span>
                    <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{p.name}</span>
                    <button 
                      onClick={() => deletePlayer(p.id)} 
                      style={{ 
                        background: 'var(--danger-bg)', 
                        color: 'var(--danger)',
                        border: 'none',
                        width: '1.25rem',
                        height: '1.25rem',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        fontSize: '0.65rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {players.length >= 2 && (
                <button 
                  className="btn-primary" 
                  onClick={handleStartGame}
                  style={{ width: '100%', padding: '0.875rem' }}
                >
                  Start Game 🚀
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Online Play */}
      <div className="glass" style={{ marginBottom: '1.5rem' }}>
        <h2>
          <span style={{ color: 'var(--accent)' }}>🎮</span> Play with Friends
        </h2>
        <div style={{ display: 'grid', gap: '0.625rem' }}>
          <button className="btn-primary" onClick={createRoom} style={{ width: '100%', padding: '0.875rem' }}>
            ➕ Create New Room
          </button>
          <div style={{ display: 'flex', gap: '0.625rem' }}>
            <input 
              type="text" 
              placeholder="Enter code" 
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              style={{ flex: 1, textTransform: 'uppercase', textAlign: 'center' }}
            />
            <button className="btn-secondary" onClick={handleJoinRoom} style={{ padding: '0.875rem 1rem' }}>
              Join
            </button>
          </div>
        </div>
      </div>
      <ReactionSelector />
    </div>
  );
}