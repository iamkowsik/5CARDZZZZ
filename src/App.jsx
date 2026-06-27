import React, { useState, useEffect } from 'react';
import { useGameState } from './context/GameStateContext';
import { getAIInsight, getAIAnalysis } from './utils/aiService';
import Sidebar from './components/Sidebar';
import SetupScreen from './components/SetupScreen';
import Leaderboard from './components/Leaderboard';
import RoundInputs from './components/RoundInputs';
import AIPrediction from './components/AIPrediction';
import AIChatWidget from './components/AIChatWidget';
import MomentumChart from './components/MomentumChart';
import Timeline from './components/Timeline';
import MatchReport from './components/MatchReport';
import HallOfFame from './components/HallOfFame';
import MatchSummaryModal from './components/MatchSummaryModal';
import { ReactionSelector, ReactionFloatingOverlay } from './components/Reactions';
import Toast from './components/Toast';

export default function App() {
  const {
    gameActive,
    players,
    history,
    eliminationScore,
    roomId,
    isHost,
    guestName,
    confirmGuestName,
    soundEnabled,
    setSoundEnabled,
    showToast,
    joinRoom,
    playSound
  } = useGameState();

  const [activeTab, setActiveTab] = useState('live');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aiInsights, setAiInsights] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam) {
      joinRoom(roomParam);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [joinRoom]);

  // Fetch AI insights when game state changes
  useEffect(() => {
    if (gameActive && players.length > 0) {
      getAIInsight(players, history, eliminationScore, guestName)
        .then(insights => {
          if (insights && insights.length > 0) {
            setAiInsights(insights);
          }
        })
        .catch(err => console.error('AI insights error:', err));
    }
  }, [gameActive, players.length, history.length, eliminationScore]);

  // Fetch AI analysis for prediction tab
  useEffect(() => {
    if (activeTab === 'prediction' && gameActive && players.length > 0) {
      getAIAnalysis(players, history, eliminationScore)
        .then(analysis => setAiAnalysis(analysis))
        .catch(err => console.error('AI analysis error:', err));
    }
  }, [activeTab, gameActive, players.length, history.length]);

  const handleToggleSound = () => {
    setSoundEnabled(!soundEnabled);
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 800;
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      }
    } catch(e) {}
  };

  const handleCopyCode = () => {
    if (roomId) {
      navigator.clipboard.writeText(roomId);
      showToast("Code Copied!", "success");
    }
  };

  const handleInviteFriends = async () => {
    if (!roomId) return;
    const link = `${window.location.origin}${window.location.pathname}?room=${roomId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join 5Cardzz', url: link });
      } catch (e) {
        navigator.clipboard.writeText(link);
        showToast("Link Copied!", "success");
      }
    } else {
      navigator.clipboard.writeText(link);
      showToast("Link Copied!", "success");
    }
  };

  const showSetup = !gameActive && activeTab !== 'stats';

  return (
    <>
      <Toast />
      
      <button 
        className="menu-btn" 
        onClick={() => { setDrawerOpen(true); playSound('click'); }}
      >
        ☰
      </button>

      <Sidebar 
        isOpen={drawerOpen} 
        onClose={() => setDrawerOpen(false)} 
        activeTab={activeTab}
        onSwitchTab={setActiveTab}
      />

      <div className="container">
        {showSetup ? (
          <SetupScreen />
        ) : (
          <div style={{ marginTop: '1rem' }}>
            <header style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              padding: '0.75rem 0.75rem 0.75rem 4rem',
              marginBottom: '0.75rem'
            }}>
              <h1 style={{ fontSize: '1.25rem' }}>5Cardzz</h1>
              {roomId && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.375rem' }}>
                  <div className="sync-indicator">
                    <div className="sync-dot"></div> 
                    <span>ROOM: {roomId}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.375rem' }}>
                    <button className="btn-secondary btn-small" onClick={handleCopyCode}>📋 Code</button>
                    <button className="btn-primary btn-small" onClick={handleInviteFriends}>📲 Share</button>
                  </div>
                </div>
              )}
            </header>

            {/* AI Insights Banner */}
            {gameActive && aiInsights && aiInsights.length > 0 && (
              <div style={{ marginBottom: '1rem' }}>
                {aiInsights.map((ins, index) => (
                  <div 
                    key={index}
                    className={`insight-card ${ins.type === 'danger' ? 'danger' : ins.type === 'warning' ? 'warning' : ''}`}
                  >
                    <span style={{ fontSize: '1rem', flexShrink: 0 }}>{ins.icon}</span>
                    <span dangerouslySetInnerHTML={{ __html: ins.msg }} />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'live' && (
              <div className="tab-page active">
                <Leaderboard />
                {gameActive && <RoundInputs />}
              </div>
            )}

            {activeTab === 'prediction' && (
              <div className="tab-page active">
                <AIPrediction analysis={aiAnalysis} />
              </div>
            )}

            {activeTab === 'chart' && (
              <div className="tab-page active">
                <MomentumChart />
              </div>
            )}

            {activeTab === 'history' && (
              <div className="tab-page active">
                <Timeline />
              </div>
            )}

            {activeTab === 'report' && (
              <div className="tab-page active">
                <MatchReport />
              </div>
            )}

            {activeTab === 'stats' && (
              <div className="tab-page active">
                <HallOfFame />
              </div>
            )}
          </div>
        )}
      </div>

      {roomId && !isHost && !guestName && players.length > 0 && (
        <div className="modal active">
          <div className="modal-content">
            <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>👋</div>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', color: 'var(--accent)' }}>Who are you?</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
              Choose your profile for AI tips
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto', marginBottom: '1rem' }}>
              {players.map(p => (
                <button 
                  key={p.id}
                  className="btn-secondary" 
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '0.75rem 1rem', fontSize: '1rem' }} 
                  onClick={() => confirmGuestName(p.name, p.id)}
                >
                  <span style={{ fontSize: '1.125rem', marginRight: '0.5rem' }}>{p.avatar || '🎮'}</span> {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <MatchSummaryModal />
      <ReactionFloatingOverlay />
      <ReactionSelector />
      <AIChatWidget />

      <button 
        className={`sound-toggle ${!soundEnabled ? 'muted' : ''}`}
        onClick={handleToggleSound}
      >
        {soundEnabled ? '🔊' : '🔇'}
      </button>
    </>
  );
}