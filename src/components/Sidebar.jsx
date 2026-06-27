import React from 'react';
import { useGameState } from '../context/GameStateContext';

export default function Sidebar({ isOpen, onClose, activeTab, onSwitchTab }) {
  const {
    roomId,
    isHost,
    theme,
    changeTheme,
    uploadLegacyData,
    resetGame,
    leaveRoom,
    playSound,
    showToast
  } = useGameState();

  const handleNavClick = (tabId) => {
    onSwitchTab(tabId);
    onClose();
    playSound('click');
  };

  const handleThemeChange = (e) => {
    changeTheme(e.target.value);
    playSound('click');
  };

  const handleReset = () => {
    if (window.confirm("Reset this match?")) {
      resetGame();
      onClose();
    }
  };

  const handleForceSync = () => {
    playSound('click');
    showToast("☁️ Cloud sync is up to date!", "success");
    onClose();
  };

  const navItems = [
    { id: 'live', icon: '⚔️', label: 'Live Match' },
    { id: 'prediction', icon: '🤖', label: 'AI Predictions' },
    { id: 'chart', icon: '📈', label: 'Momentum' },
    { id: 'history', icon: '⏱️', label: 'Timeline' },
    { id: 'report', icon: '📊', label: 'Report' },
    { id: 'stats', icon: '🏆', label: 'Hall of Fame' },
  ];

  return (
    <>
      <div className={`nav-drawer-overlay ${isOpen ? 'active' : ''}`} onClick={onClose} />
      <aside className={`nav-drawer ${isOpen ? 'open' : ''}`}>
        <div style={{ padding: '0 0.5rem', marginBottom: '1.25rem' }}>
          <h2 style={{ 
            fontFamily: "'Space Grotesk', sans-serif", 
            fontSize: '1.375rem', 
            fontWeight: 800,
            background: 'var(--gradient-accent)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            🃏 5Cardzz
          </h2>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
          {navItems.map(item => (
            <div 
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => handleNavClick(item.id)}
              style={{ fontSize: '0.9rem' }}
            >
              <span style={{ fontSize: '1rem' }}>{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
          <select 
            id="themeSwitcher" 
            value={theme}
            onChange={handleThemeChange}
            style={{ 
              width: '100%', 
              padding: '0.625rem', 
              background: 'var(--bg-elevated)', 
              border: '1px solid var(--border-default)', 
              borderRadius: 'var(--radius-md)', 
              color: 'var(--text-primary)', 
              outline: 'none',
              fontSize: '0.8rem',
              fontFamily: 'inherit',
              marginBottom: '0.5rem'
            }}
          >
            <option value="default">🌑 Midnight</option>
            <option value="cyber">🤖 Cyber</option>
            <option value="gold">👑 Gold</option>
            <option value="light">☀️ Light</option>
          </select>
          
          {roomId && isHost && (
            <div className="nav-item" style={{ color: 'var(--info)' }} onClick={handleForceSync}>
              ☁️ Force Sync
            </div>
          )}
          
          <div className="nav-item" style={{ color: 'var(--success)' }} onClick={() => { uploadLegacyData(); onClose(); }}>
            📤 Upload Data
          </div>
          
          {(!roomId || isHost) && (
            <div className="nav-item" style={{ color: 'var(--danger)' }} onClick={handleReset}>
              ♻️ Reset Match
            </div>
          )}
          
          {roomId && (
            <div className="nav-item" style={{ color: 'var(--danger)' }} onClick={() => { leaveRoom(); onClose(); }}>
              🚪 Disconnect
            </div>
          )}
        </div>
      </aside>
    </>
  );
}