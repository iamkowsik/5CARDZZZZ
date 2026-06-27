import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { db } from '../firebase';
import { doc, setDoc, getDoc, updateDoc, onSnapshot, serverTimestamp, collection, getDocs } from 'firebase/firestore';
import { useSound } from '../hooks/useSound';
import { getGroqAnalysis } from '../utils/groq';
import { computeAnalytics } from '../utils/analytics';
import { normalizePlayerName } from '../utils/nameNormalizer';

const GameStateContext = createContext();

export function GameStateProvider({ children }) {
  // --- CORE GAME STATE ---
  const [players, setPlayers] = useState([]);
  const [history, setHistory] = useState([]);
  const [gameActive, setGameActive] = useState(false);
  const [eliminationScore, setEliminationScore] = useState(100);
  const [nextPlayerId, setNextPlayerId] = useState(1);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [theme, setTheme] = useState('default');
  const [version, setVersion] = useState(0);

  // --- MULTIPLAYER STATE ---
  const [roomId, setRoomId] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [guestName, setGuestName] = useState(null);
  const [guestPlayerId, setGuestPlayerId] = useState(null);
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [reactions, setReactions] = useState([]);

  // --- TOAST NOTIFICATIONS ---
  const [toasts, setToasts] = useState([]);
  
  // --- ANALYTICS / STATS ---
  const [allTimeHistory, setAllTimeHistory] = useState([]);
  const [hallOfFame, setHallOfFame] = useState(null);
  const [loadingHallOfFame, setLoadingHallOfFame] = useState(false);
  
  // --- WINNER / MODALS ---
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [matchSummaryData, setMatchSummaryData] = useState(null);

  // --- GROQ AI COMMENTARY ---
  const [groqAnalysis, setGroqAnalysis] = useState(null);
  const [loadingGroq, setLoadingGroq] = useState(false);

  // --- SAFE MIGRATION SYSTEM ---
  const [migrationDryRun, setMigrationDryRun] = useState(null);
  const [loadingMigration, setLoadingMigration] = useState(false);

  // --- REFS FOR SYNC CONTROL ---
  const lastSourceRef = useRef('local');
  const lastBroadcastVersionRef = useRef(-1);
  const syncTimeoutRef = useRef(null);
  const unsubscribeRoomRef = useRef(null);
  const unsubscribeReactionsRef = useRef(null);
  const prevPlayersStateRef = useRef([]);
  const winnerShownForVersionRef = useRef(-1);

  // --- SOUND effects ---
  const playSound = useSound(soundEnabled);

  // --- TOAST UTILITY ---
  const showToast = useCallback((msg, type = 'info') => {
    const id = Date.now() + Math.random().toString(36).substring(2, 6);
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  // --- CONFETTI EFFECT ---
  const triggerConfetti = useCallback(() => {
    for (let i = 0; i < 60; i++) {
      setTimeout(() => {
        const el = document.createElement('div');
        el.className = 'confetti';
        el.style.left = Math.random() * 100 + '%';
        el.style.background = ['#fbbf24', '#f59e0b', '#d97706', '#fca5a5', '#86efac'][Math.floor(Math.random() * 5)];
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 3000);
      }, i * 30);
    }
  }, []);

  // --- GROQ AI LOADER ---
  const fetchGroqAnalysis = useCallback(async (analyticsData) => {
    if (players.length === 0) return;
    setLoadingGroq(true);
    try {
      const result = await getGroqAnalysis(players, history, eliminationScore, analyticsData);
      setGroqAnalysis(result);
    } catch (e) {
      console.error("[GROQ] Error fetching analysis:", e);
    } finally {
      setLoadingGroq(false);
    }
  }, [players, history, eliminationScore]);

  useEffect(() => {
    if (gameActive && history.length > 0) {
      const { data } = computeAnalytics(players, history, eliminationScore, guestPlayerId, isHost);
      fetchGroqAnalysis(data);
    }
  }, [history.length, gameActive, eliminationScore, guestPlayerId, isHost, players, fetchGroqAnalysis]);

  // --- MULTIPLAYER ROOM LISTENERS (SUBSCRIBE) ---
  const leaveRoom = useCallback(() => {
    if (unsubscribeRoomRef.current) unsubscribeRoomRef.current();
    if (unsubscribeReactionsRef.current) unsubscribeReactionsRef.current();
    unsubscribeRoomRef.current = null;
    unsubscribeReactionsRef.current = null;

    setRoomId(null);
    setIsHost(false);
    setGuestName(null);
    setGuestPlayerId(null);
    
    // Reset to local backup
    const saved = localStorage.getItem('fiveCardsState');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.players) setPlayers(parsed.players);
        if (parsed.history) setHistory(parsed.history);
        if (parsed.gameActive !== undefined) setGameActive(parsed.gameActive);
        if (parsed.eliminationScore !== undefined) setEliminationScore(parsed.eliminationScore);
        if (parsed.version !== undefined) setVersion(parsed.version);
      } catch (e) {}
    }
    
    showToast("Left room", "success");
  }, [showToast]);

  const setupRoomListeners = useCallback((roomCode) => {
    if (unsubscribeRoomRef.current) unsubscribeRoomRef.current();
    if (unsubscribeReactionsRef.current) unsubscribeReactionsRef.current();

    let lastReactionTs = Date.now();
    let lastJoinTs = Date.now();

    // 1. Room state subscriber
    unsubscribeRoomRef.current = onSnapshot(doc(db, "rooms", roomCode), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.gameState) {
          // Host ignores remote echoes unless version mismatch needs overriding
          if (lastSourceRef.current === 'local' && isHost) {
            console.log("[SYNC] Host ignoring remote echo");
            return;
          }

          // Guest syncs remote state
          console.log("[SYNC] Guest received v" + data.gameState.version);
          lastSourceRef.current = 'remote';
          setPlayers(data.gameState.players || []);
          setHistory(data.gameState.history || []);
          setGameActive(data.gameState.gameActive);
          setEliminationScore(data.gameState.eliminationScore || 100);
          setVersion(data.gameState.version);
        }
      } else {
        if (!isHost) {
          showToast("Room not found. Check the code.", "error");
          leaveRoom();
        }
      }
    });

    // 2. Reactions and guest notification listener
    unsubscribeReactionsRef.current = onSnapshot(doc(db, "rooms", roomCode), (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      
      // Floating reactions trigger
      if (d.lastReaction && d.lastReaction.ts > lastReactionTs) {
        lastReactionTs = d.lastReaction.ts;
        if (Date.now() - d.lastReaction.ts < 5000) {
          const id = Date.now() + Math.random().toString(36).substring(2, 6);
          setReactions(prev => [...prev, { id, emoji: d.lastReaction.emoji, left: 20 + Math.random() * 60 }]);
          setTimeout(() => {
            setReactions(prev => prev.filter(r => r.id !== id));
          }, 2300);
        }
      }

      // Guest notifications
      if (d.lastJoin && d.lastJoin.ts > lastJoinTs && isHost) {
        lastJoinTs = d.lastJoin.ts;
        showToast(`📱 ${d.lastJoin.name} joined the room!`, "info");
      }
    });
  }, [isHost, showToast, leaveRoom]);

  // --- LOCAL STORAGE PERSISTENCE ---
  useEffect(() => {
    try {
      localStorage.setItem('fiveCardsState', JSON.stringify({
        players,
        history,
        gameActive,
        soundEnabled,
        nextPlayerId,
        eliminationScore,
        version,
        roomId,
        isHost,
        guestName,
        guestPlayerId
      }));
    } catch (e) {
      console.error("[STATE] Error saving to localStorage", e);
    }
  }, [players, history, gameActive, soundEnabled, nextPlayerId, eliminationScore, version, roomId, isHost, guestName, guestPlayerId]);

  // --- GAME INITIAL LOADING ---
  useEffect(() => {
    try {
      const saved = localStorage.getItem('fiveCardsState');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.players) setPlayers(parsed.players);
        if (parsed.history) setHistory(parsed.history);
        if (parsed.gameActive !== undefined) setGameActive(parsed.gameActive);
        if (parsed.soundEnabled !== undefined) setSoundEnabled(parsed.soundEnabled);
        if (parsed.nextPlayerId !== undefined) setNextPlayerId(parsed.nextPlayerId);
        if (parsed.eliminationScore !== undefined) setEliminationScore(parsed.eliminationScore);
        if (parsed.version !== undefined) {
          setVersion(parsed.version);
          winnerShownForVersionRef.current = parsed.version;
        }
        if (parsed.roomId) {
          setRoomId(parsed.roomId);
          setIsHost(parsed.isHost || false);
          if (parsed.guestName) setGuestName(parsed.guestName);
          if (parsed.guestPlayerId) setGuestPlayerId(parsed.guestPlayerId);
          
          console.log("[ROOM] Reconnecting to room:", parsed.roomId, "Host:", parsed.isHost);
          setupRoomListeners(parsed.roomId);
        }
      }
      const savedTheme = localStorage.getItem('5cardzz_theme');
      if (savedTheme) {
        setTheme(savedTheme);
        document.body.setAttribute('data-theme', savedTheme);
      }
      
      // Auto-load Hall of Fame stats on startup
      loadHallOfFame();
    } catch (e) {
      console.error("[STATE] Error loading local storage", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateLocalState = useCallback((updates) => {
    lastSourceRef.current = 'local';
    
    setVersion(prev => {
      if (updates.players !== undefined) setPlayers(updates.players);
      if (updates.history !== undefined) setHistory(updates.history);
      if (updates.gameActive !== undefined) setGameActive(updates.gameActive);
      if (updates.eliminationScore !== undefined) setEliminationScore(updates.eliminationScore);
      if (updates.nextPlayerId !== undefined) setNextPlayerId(updates.nextPlayerId);
      
      return prev + 1;
    });
  }, []);

  // --- STATS LOGGING ENGINE ---
  const recordGameResult = useCallback(async (statePlayers, stateElim, winnerId) => {
    try {
      const batch = statePlayers.map(async p => {
        const key = p.name.trim().toLowerCase().replace(/\s+/g, '_');
        const ref = doc(db, 'playerStats', key);
        const snap = await getDoc(ref);
        const existing = snap.exists() ? snap.data() : {
          displayName: p.name,
          totalWins: 0, totalGamesPlayed: 0,
          totalPointsScored: 0, totalRoundsPlayed: 0,
          totalEliminations: 0, gameHistory: [],
          currentStreak: 0, bestStreak: 0
        };
        const totalPts = p.roundScores ? p.roundScores.reduce((a, b) => a + b, 0) : 0;
        const isWinner = p.id === winnerId;
        const wasEliminated = p.eliminated;
        const gameRecord = {
          date: new Date().toISOString(),
          score: p.score,
          rounds: p.roundScores ? p.roundScores.length : 0,
          won: isWinner,
          eliminated: wasEliminated,
          eliminationScore: stateElim
        };
        
        const curStreak = isWinner ? (existing.currentStreak || 0) + 1 : 0;
        const bestStreak = Math.max(existing.bestStreak || 0, curStreak);
        
        await setDoc(ref, {
          displayName: p.name,
          totalWins: existing.totalWins + (isWinner ? 1 : 0),
          totalGamesPlayed: existing.totalGamesPlayed + 1,
          totalPointsScored: existing.totalPointsScored + totalPts,
          totalRoundsPlayed: existing.totalRoundsPlayed + (p.roundScores ? p.roundScores.length : 0),
          totalEliminations: existing.totalEliminations + (wasEliminated ? 1 : 0),
          avgPointsPerRound: ((existing.totalPointsScored + totalPts) / Math.max(1, existing.totalRoundsPlayed + (p.roundScores ? p.roundScores.length : 0))).toFixed(2),
          gameHistory: [...(existing.gameHistory || []).slice(-49), gameRecord],
          currentStreak: curStreak,
          bestStreak,
          lastPlayed: serverTimestamp()
        }, { merge: true });
      });
      await Promise.all(batch);
      console.log('[STATS] Game results recorded to cloud.');
    } catch (e) {
      console.error('[STATS] Error recording stats:', e);
    }
  }, []);

  // --- REACTIVE GAME OBSERVERS ---
  useEffect(() => {
    // 1. Elimination Toasts (triggers on player list elimination transitions)
    if (gameActive && prevPlayersStateRef.current.length > 0) {
      players.forEach(p => {
        const lastP = prevPlayersStateRef.current.find(lp => lp.id === p.id);
        if (lastP && !lastP.eliminated && p.eliminated) {
          const elimCount = players.filter(x => x.eliminated).length;
          showToast(`💀 ${p.name} eliminated! (#${elimCount} out)`, "error");
          
          const pitchMap = { 1: 'eliminate', 2: 'eliminate', 3: 'undo', 4: 'reset' };
          playSound(pitchMap[elimCount] || 'eliminate');
        }
      });
    }
    prevPlayersStateRef.current = JSON.parse(JSON.stringify(players));

    // 2. Winner Detection
    const activePlayers = players.filter(p => !p.eliminated);
    if (activePlayers.length === 1 && history.length > 0 && winnerShownForVersionRef.current !== version) {
      winnerShownForVersionRef.current = version;
      const winner = activePlayers[0];
      
      playSound('winner');
      triggerConfetti();

      // Create match summary details
      const mvp = [...players].filter(p => p.roundScores && p.roundScores.length > 0)
          .sort((a, b) => (a.score / a.roundScores.length) - (b.score / b.roundScores.length))[0];
      
      let bestRound = null, bestRoundTotal = 0;
      history.forEach(h => {
        const total = Object.values(h.scores).reduce((s, v) => s + v, 0);
        if (total > bestRoundTotal) { bestRoundTotal = total; bestRound = h.round; }
      });
      const elimPlayers = players.filter(p => p.eliminated);

      setMatchSummaryData({
        winnerName: winner.name,
        winnerAvatar: winner.avatar || '👑',
        winnerScore: winner.score,
        mvpName: mvp ? `${mvp.avatar || '🎮'} ${mvp.name}` : '—',
        mvpAvg: mvp ? (mvp.score / Math.max(1, mvp.roundScores.length)).toFixed(1) : '',
        bestRound,
        bestRoundTotal,
        roundsPlayed: history.length,
        elimCount: elimPlayers.length,
        totalCount: players.length
      });
      setShowSummaryModal(true);

      // Save results
      recordGameResult(players, eliminationScore, winner.id);

      if (isHost || !roomId) {
        updateLocalState({ gameActive: false });
      }
    }
  }, [players, history, gameActive, version, isHost, roomId, playSound, triggerConfetti, showToast, recordGameResult, updateLocalState, eliminationScore]);

  // --- DEBOUNCED MULTIPLAYER SYNC (BROADCAST) ---
  useEffect(() => {
    if (roomId && isHost && lastSourceRef.current === 'local') {
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
      
      syncTimeoutRef.current = setTimeout(() => {
        console.log("[SYNC] Broadcasting v" + version);
        lastBroadcastVersionRef.current = version;
        
        setDoc(doc(db, "rooms", roomId), {
          gameState: {
            players,
            history,
            gameActive,
            eliminationScore,
            version
          },
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(e => console.error("[SYNC] Error:", e));
      }, 300);
    }
    
    return () => {
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [players, history, gameActive, eliminationScore, version, roomId, isHost]);

  // --- STATE-CHANGING GAME FUNCTIONS ---

  const addPlayer = useCallback((name, avatar) => {
    if (roomId && !isHost) return showToast("Only the host can add players", "error");
    if (!name) return showToast("Enter a player name", "error");

    const normalized = normalizePlayerName(name);

    if (players.some(p => p.name.toLowerCase() === normalized.toLowerCase())) {
      return showToast("Player exists", "error");
    }

    const newPlayers = [...players, {
      id: nextPlayerId,
      name: normalized,
      avatar,
      score: 0,
      eliminated: false,
      roundScores: Array(history.length).fill(0),
      wins: 0,
      losses: 0
    }];

    updateLocalState({
      players: newPlayers,
      nextPlayerId: nextPlayerId + 1
    });

    showToast(`${avatar} ${normalized} added!`, "success");
    playSound('add');
  }, [players, history, nextPlayerId, roomId, isHost, updateLocalState, playSound, showToast]);

  const deletePlayer = useCallback((id) => {
    if (roomId && !isHost) return showToast("Only the host can manage players", "error");
    const newPlayers = players.filter(p => p.id !== id);
    updateLocalState({ players: newPlayers });
    playSound('delete');
  }, [players, roomId, isHost, updateLocalState, playSound, showToast]);

  const startGame = useCallback((targetScore) => {
    if (roomId && !isHost) return showToast("Only the host can start the game", "error");
    if (players.length < 2) return showToast("Need at least 2 players", "error");

    const elScore = parseInt(targetScore) || 100;
    const newPlayers = players.map(p => ({ ...p, score: 0, eliminated: false, roundScores: [] }));

    updateLocalState({
      gameActive: true,
      eliminationScore: elScore,
      history: [],
      players: newPlayers
    });

    playSound('success');
    showToast("Game started! 🚀", "success");
  }, [players, roomId, isHost, updateLocalState, playSound, showToast]);

  const submitRound = useCallback(async (roundScores) => {
    // roundScores: { [playerId]: score }
    const btn = document.getElementById('submitBtn');
    try {
      let hasScores = false;
      players.forEach(p => {
        if (p.eliminated) return;
        const val = roundScores[p.id] || 0;
        if (val > 0) hasScores = true;
      });

      if (!hasScores) return showToast("Enter at least one score!", "error");

      if (navigator.vibrate) navigator.vibrate(10);
      await new Promise(r => setTimeout(r, 200));

      let eliminatedCount = 0;
      const newPlayers = players.map(p => {
        if (p.eliminated) return p;
        const add = roundScores[p.id] || 0;
        const newScore = p.score + add;
        const isOut = newScore >= eliminationScore;
        if (isOut) eliminatedCount++;

        return {
          ...p,
          score: newScore,
          roundScores: [...(p.roundScores || []), add],
          eliminated: isOut
        };
      });

      const newHistory = [...history, {
        round: history.length + 1,
        scores: roundScores,
        timestamp: new Date().toLocaleTimeString()
      }];

      updateLocalState({ players: newPlayers, history: newHistory });

      if (eliminatedCount > 0) {
        // Play a distinct variant for each eliminated player, staggered
        const variants = ['eliminate1', 'eliminate2', 'eliminate3'];
        for (let i = 0; i < eliminatedCount; i++) {
          setTimeout(() => playSound(variants[i % 3]), i * 350);
        }
      } else {
        playSound('success');
      }

      if (navigator.vibrate) navigator.vibrate([20, 50, 20]);
      showToast("Round saved successfully!", "success");
    } catch (e) {
      console.error("[ENGINE] Error submitting round:", e);
      showToast("Failed to save round data.", "error");
    }
  }, [players, history, eliminationScore, updateLocalState, playSound, showToast]);

  const undoRound = useCallback(() => {
    if (roomId && !isHost) return showToast("Host only action", "error");
    if (history.length === 0) return showToast("No rounds to undo", "error");

    const lastHistory = history[history.length - 1];
    const newPlayers = players.map(p => {
      const deduction = lastHistory.scores[p.id] || 0;
      const roundScores = [...(p.roundScores || [])];
      roundScores.pop();
      const newScore = Math.max(0, p.score - deduction);
      return {
        ...p,
        score: newScore,
        roundScores,
        eliminated: p.eliminated && newScore >= eliminationScore ? true :
                    p.eliminated && newScore < eliminationScore ? false : p.eliminated
      };
    });

    const newHistory = history.slice(0, -1);
    updateLocalState({ players: newPlayers, history: newHistory });
    showToast("Round Undone", "info");
    playSound('undo');
  }, [players, history, eliminationScore, roomId, isHost, updateLocalState, playSound, showToast]);

  // --- EDIT A PAST ROUND SCORE ---
  const editRoundScore = useCallback((roundIndex, playerId, newScore) => {
    if (roomId && !isHost) return showToast("Host only action", "error");

    const parsed = parseInt(newScore);
    if (isNaN(parsed) || parsed < 0) return;

    // Rebuild history with the patched score
    const newHistory = history.map((h, idx) => {
      if (idx !== roundIndex) return h;
      return { ...h, scores: { ...h.scores, [playerId]: parsed } };
    });

    // Recalculate all player totals and elimination from scratch
    const newPlayers = players.map(p => {
      const total = newHistory.reduce((sum, h) => sum + (h.scores[p.id] || 0), 0);
      const newRoundScores = newHistory.map(h => h.scores[p.id] || 0);
      return {
        ...p,
        score: total,
        roundScores: newRoundScores,
        eliminated: total >= eliminationScore,
      };
    });

    updateLocalState({ history: newHistory, players: newPlayers });
    playSound('click');
  }, [players, history, eliminationScore, roomId, isHost, updateLocalState, playSound, showToast]);

  const resetGame = useCallback(() => {
    if (roomId && !isHost) return showToast("Host only action", "error");
    
    winnerShownForVersionRef.current = -1;
    setShowSummaryModal(false);
    setGroqAnalysis(null);
    
    updateLocalState({ gameActive: false, history: [] });
    playSound('reset');
    showToast("Match reset to setup screen", "success");
  }, [roomId, isHost, updateLocalState, playSound, showToast]);

  const rematch = useCallback(() => {
    if (roomId && !isHost) return showToast("Only the host can start a rematch", "error");
    
    setShowSummaryModal(false);
    setGroqAnalysis(null);
    
    const newPlayers = players.map(p => ({
      ...p, score: 0, eliminated: false, roundScores: []
    }));
    
    updateLocalState({ gameActive: true, history: [], players: newPlayers });
    playSound('success');
    showToast("🔄 Rematch started!", "success");
  }, [players, roomId, isHost, updateLocalState, playSound, showToast]);

  // --- MULTIPLAYER ROOM CREATION AND CONNECTION ---

  const createRoom = useCallback(async () => {
    const newId = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    // Set host state first locally
    setIsHost(true);
    setRoomId(newId);
    lastSourceRef.current = 'local';
    
    try {
      await setDoc(doc(db, 'rooms', newId), {
        gameState: {
          players: players || [],
          history: history || [],
          gameActive: gameActive || false,
          eliminationScore: eliminationScore || 100,
          version: version
        },
        createdAt: serverTimestamp()
      });
      console.log('[ROOM] Room created in cloud:', newId);
      showToast(`✅ Room ${newId} created! Share the code.`, 'success');
      setupRoomListeners(newId);
    } catch (e) {
      console.error('[ROOM] Create error:', e);
      showToast('Failed to create room. Check connection.', 'error');
    }
  }, [players, history, gameActive, eliminationScore, version, showToast, setupRoomListeners]);

  const joinRoom = useCallback((code) => {
    const roomCode = code.trim().toUpperCase();
    if (!roomCode) return showToast("Enter a room code", "error");

    setIsHost(false);
    setRoomId(roomCode);
    lastSourceRef.current = 'remote';
    
    showToast(`Joining Room ${roomCode}...`, "info");
    setupRoomListeners(roomCode);
  }, [showToast, setupRoomListeners]);

  // --- MULTIPLAYER ROOM ACTIONS (DUPLICATE REMOVED) ---

  // --- PERSONAL PROFILE SELECTION FOR GUEST ---
  const confirmGuestName = useCallback((name, id) => {
    if (!name) return;
    const normalized = normalizePlayerName(name);
    setGuestName(normalized);
    setGuestPlayerId(id);
    setGuestModalOpen(false);

    if (roomId) {
      updateDoc(doc(db, 'rooms', roomId), {
        lastJoin: { name: normalized, ts: Date.now() }
      }).catch(() => {});
    }
    showToast(`Welcome, ${normalized}! 🎮`, "success");
  }, [roomId, showToast]);

  // --- SYNCED REACTIONS ---
  const sendReaction = useCallback((emoji) => {
    // Show locally immediately
    const id = Date.now() + Math.random().toString(36).substring(2, 6);
    setReactions(prev => [...prev, { id, emoji, left: 20 + Math.random() * 60 }]);
    setTimeout(() => {
      setReactions(prev => prev.filter(r => r.id !== id));
    }, 2300);

    // Sync to Firestore
    if (roomId) {
      updateDoc(doc(db, 'rooms', roomId), {
        lastReaction: { emoji, ts: Date.now() }
      }).catch(() => {});
    }
  }, [roomId]);

  const loadHallOfFame = useCallback(async () => {
    setLoadingHallOfFame(true);
    try {
      const snap = await getDocs(collection(db, 'playerStats'));
      if (snap.empty) {
        setHallOfFame([]);
        setLoadingHallOfFame(false);
        return;
      }
      const data = [];
      snap.forEach(d => data.push({ id: d.id, ...d.data() }));
      setHallOfFame(data);
    } catch (e) {
      console.error('[STATS] Load Hall of Fame error:', e);
      showToast("Failed to load Cloud Stats.", "error");
    } finally {
      setLoadingHallOfFame(false);
    }
  }, [showToast]);

  // --- STATS MANAGEMENT ---
  const syncStatsFromAllRooms = useCallback(async () => {
    showToast("Syncing all-time cloud game history...", "info");
    try {
      const snap = await getDocs(collection(db, 'rooms'));
      if (snap.empty) {
        showToast("No room sessions found in cloud.", "info");
        return;
      }
      
      const playerStatsMap = {};
      
      snap.forEach(docSnap => {
        const roomData = docSnap.data();
        const gameState = roomData.gameState;
        if (!gameState || !gameState.players || !gameState.history || gameState.history.length === 0) return;
        
        const activePlayers = gameState.players.filter(p => !p.eliminated);
        if (activePlayers.length !== 1) return; // incomplete games ignored
        
        const winner = activePlayers[0];
        
        gameState.players.forEach(p => {
          const cleanName = normalizePlayerName(p.name);
          const key = cleanName.toLowerCase().replace(/\s+/g, '_');
          if (!playerStatsMap[key]) {
            playerStatsMap[key] = {
              displayName: cleanName,
              totalWins: 0,
              totalGamesPlayed: 0,
              totalPointsScored: 0,
              totalRoundsPlayed: 0,
              totalEliminations: 0,
              gameHistory: [],
              currentStreak: 0,
              bestStreak: 0
            };
          }
          
          const totalPts = p.roundScores ? p.roundScores.reduce((a, b) => a + b, 0) : 0;
          const isWinner = p.id === winner.id;
          const wasEliminated = p.eliminated;
          
          playerStatsMap[key].totalWins += isWinner ? 1 : 0;
          playerStatsMap[key].totalGamesPlayed += 1;
          playerStatsMap[key].totalPointsScored += totalPts;
          playerStatsMap[key].totalRoundsPlayed += p.roundScores ? p.roundScores.length : 0;
          playerStatsMap[key].totalEliminations += wasEliminated ? 1 : 0;
          
          playerStatsMap[key].gameHistory.push({
            date: roomData.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
            score: p.score,
            rounds: p.roundScores ? p.roundScores.length : 0,
            won: isWinner,
            eliminated: wasEliminated,
            eliminationScore: gameState.eliminationScore || 100
          });
        });
      });
      
      // Calculate streaks for all histories
      Object.keys(playerStatsMap).forEach(key => {
        const p = playerStatsMap[key];
        p.gameHistory.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        let curStreak = 0;
        let maxStreak = 0;
        p.gameHistory.forEach(record => {
          if (record.won) {
            curStreak++;
            maxStreak = Math.max(maxStreak, curStreak);
          } else {
            curStreak = 0;
          }
        });
        
        p.currentStreak = curStreak;
        p.bestStreak = maxStreak;
      });

      // Write aggregated stats back to playerStats collection
      const batch = Object.keys(playerStatsMap).map(async key => {
        const p = playerStatsMap[key];
        p.avgPointsPerRound = (p.totalPointsScored / Math.max(1, p.totalRoundsPlayed)).toFixed(2);
        p.gameHistory = p.gameHistory.slice(-50);
        p.lastPlayed = serverTimestamp();
        await setDoc(doc(db, 'playerStats', key), p);
      });
      
      await Promise.all(batch);
      showToast("All-time cloud stats successfully reconstructed!", "success");
      loadHallOfFame();
    } catch (e) {
      console.error("[STATS] Sync error:", e);
      showToast("Sync failed: " + e.message, "error");
    }
  }, [showToast, loadHallOfFame]);

  // --- MIGRATION DRY RUN ---
  const runMigrationDryRun = useCallback(async () => {
    setLoadingMigration(true);
    try {
      const snapStats = await getDocs(collection(db, 'playerStats'));
      const snapRooms = await getDocs(collection(db, 'rooms'));
      
      const currentStats = [];
      snapStats.forEach(d => currentStats.push({ id: d.id, ...d.data() }));

      const obsoleteKeys = ['aakash', 'kowshik', 'moni', 'prabu', 'saro'];
      const canonicalKeys = ['akash', 'kowsik', 'monish', 'prabhu', 'saravanan'];
      
      const detectedMerges = [];
      let totalGamesOriginal = 0;
      let totalWinsOriginal = 0;
      
      currentStats.forEach(p => {
        totalGamesOriginal += (p.totalGamesPlayed || 0);
        totalWinsOriginal += (p.totalWins || 0);
      });

      const merges = {
        'aakash': 'akash',
        'kowshik': 'kowsik',
        'moni': 'monish',
        'prabu': 'prabhu',
        'saro': 'saravanan'
      };

      Object.entries(merges).forEach(([obsKey, canKey]) => {
        const obsDoc = currentStats.find(p => p.id === obsKey);
        const canDoc = currentStats.find(p => p.id === canKey);
        if (obsDoc) {
          detectedMerges.push({
            from: obsDoc.displayName,
            to: canDoc ? canDoc.displayName : (canKey.charAt(0).toUpperCase() + canKey.slice(1)),
            fromGames: obsDoc.totalGamesPlayed || 0,
            toGames: canDoc ? (canDoc.totalGamesPlayed || 0) : 0,
            fromWins: obsDoc.totalWins || 0,
            toWins: canDoc ? (canDoc.totalWins || 0) : 0
          });
        }
      });

      setMigrationDryRun({
        originalTotalGames: totalGamesOriginal,
        originalTotalWins: totalWinsOriginal,
        detectedMerges,
        obsoleteToDelete: obsoleteKeys.filter(k => currentStats.some(p => p.id === k)),
        canonicalToUpdate: canonicalKeys,
        timestamp: new Date().toLocaleTimeString()
      });

      showToast("📋 Migration Dry-Run complete! Review details in the Hall of Fame.", "success");
    } catch (e) {
      console.error("[MIGRATION DRY RUN] Error:", e);
      showToast("Dry run failed: " + e.message, "error");
    } finally {
      setLoadingMigration(false);
    }
  }, [showToast]);

  // --- EXECUTE NAME MIGRATION ---
  const executeMigration = useCallback(async () => {
    if (!migrationDryRun) return;
    setLoadingMigration(true);
    showToast("1. Backing up playerStats collection...", "info");
    try {
      const currentStatsSnap = await getDocs(collection(db, 'playerStats'));
      
      const oldBackupSnap = await getDocs(collection(db, 'playerStatsBackup'));
      const deleteBackupPromises = oldBackupSnap.docs.map(d => deleteDoc(doc(db, 'playerStatsBackup', d.id)));
      await Promise.all(deleteBackupPromises);

      const backupPromises = [];
      currentStatsSnap.forEach(docSnap => {
        const ref = doc(db, 'playerStatsBackup', docSnap.id);
        backupPromises.push(setDoc(ref, docSnap.data()));
      });
      await Promise.all(backupPromises);
      showToast("Backup created in 'playerStatsBackup'.", "success");

      showToast("2. Re-aggregating stats from all rooms...", "info");
      const roomsSnap = await getDocs(collection(db, 'rooms'));
      const playerStatsMap = {};

      roomsSnap.forEach(docSnap => {
        const roomData = docSnap.data();
        const gameState = roomData.gameState;
        if (!gameState || !gameState.players || !gameState.history || gameState.history.length === 0) return;
        
        const activePlayers = gameState.players.filter(p => !p.eliminated);
        if (activePlayers.length !== 1) return;
        
        const winner = activePlayers[0];
        
        gameState.players.forEach(p => {
          const cleanName = normalizePlayerName(p.name);
          const key = cleanName.toLowerCase().replace(/\s+/g, '_');
          
          if (!playerStatsMap[key]) {
            playerStatsMap[key] = {
              displayName: cleanName,
              totalWins: 0,
              totalGamesPlayed: 0,
              totalPointsScored: 0,
              totalRoundsPlayed: 0,
              totalEliminations: 0,
              gameHistory: [],
              currentStreak: 0,
              bestStreak: 0
            };
          }
          
          const totalPts = p.roundScores ? p.roundScores.reduce((a, b) => a + b, 0) : 0;
          const isWinner = p.id === winner.id;
          const wasEliminated = p.eliminated;
          
          playerStatsMap[key].totalWins += isWinner ? 1 : 0;
          playerStatsMap[key].totalGamesPlayed += 1;
          playerStatsMap[key].totalPointsScored += totalPts;
          playerStatsMap[key].totalRoundsPlayed += p.roundScores ? p.roundScores.length : 0;
          playerStatsMap[key].totalEliminations += wasEliminated ? 1 : 0;
          
          playerStatsMap[key].gameHistory.push({
            date: roomData.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
            score: p.score,
            rounds: p.roundScores ? p.roundScores.length : 0,
            won: isWinner,
            eliminated: wasEliminated,
            eliminationScore: gameState.eliminationScore || 100
          });
        });
      });

      Object.keys(playerStatsMap).forEach(key => {
        const p = playerStatsMap[key];
        p.gameHistory.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        let curStreak = 0;
        let maxStreak = 0;
        p.gameHistory.forEach(record => {
          if (record.won) {
            curStreak++;
            maxStreak = Math.max(maxStreak, curStreak);
          } else {
            curStreak = 0;
          }
        });
        p.currentStreak = curStreak;
        p.bestStreak = maxStreak;
        p.avgPointsPerRound = (p.totalPointsScored / Math.max(1, p.totalRoundsPlayed)).toFixed(2);
        p.gameHistory = p.gameHistory.slice(-50);
        p.lastPlayed = serverTimestamp();
      });

      showToast("3. Writing canonical records...", "info");
      const writePromises = Object.entries(playerStatsMap).map(([key, data]) => {
        return setDoc(doc(db, 'playerStats', key), data);
      });
      await Promise.all(writePromises);

      showToast("4. Deleting obsolete document keys...", "info");
      const obsoleteKeys = ['aakash', 'kowshik', 'moni', 'prabu', 'saro'];
      const deletePromises = obsoleteKeys.map(key => {
        return deleteDoc(doc(db, 'playerStats', key));
      });
      await Promise.all(deletePromises);

      showToast("5. Verifying database consistency...", "info");
      const newStatsSnap = await getDocs(collection(db, 'playerStats'));
      let newTotalGames = 0;
      let newTotalWins = 0;
      newStatsSnap.forEach(d => {
        const data = d.data();
        newTotalGames += (data.totalGamesPlayed || 0);
        newTotalWins += (data.totalWins || 0);
      });

      if (newTotalGames !== migrationDryRun.originalTotalGames || newTotalWins !== migrationDryRun.originalTotalWins) {
        showToast(`⚠️ Consistency Warning: Totals mismatch (Games: ${migrationDryRun.originalTotalGames} vs ${newTotalGames})`, "warning");
      } else {
        showToast("✅ Verification Success: Totals match perfectly!", "success");
      }

      playSound('winner');
      showToast("🚀 Migration completed successfully!", "success");
      setMigrationDryRun(null);
      loadHallOfFame();
    } catch (e) {
      console.error("[MIGRATION EXECUTE] Error:", e);
      showToast("Migration failed: " + e.message, "error");
    } finally {
      setLoadingMigration(false);
    }
  }, [migrationDryRun, loadHallOfFame, playSound, showToast]);

  // --- ROLLBACK MIGRATION ---
  const rollbackStatsMigration = useCallback(async () => {
    setLoadingMigration(true);
    showToast("Reverting stats from pre-migration backup...", "info");
    try {
      const backupSnap = await getDocs(collection(db, 'playerStatsBackup'));
      if (backupSnap.empty) {
        showToast("❌ No backup found to restore!", "error");
        setLoadingMigration(false);
        return;
      }

      const currentStatsSnap = await getDocs(collection(db, 'playerStats'));
      const deletePromises = currentStatsSnap.docs.map(d => deleteDoc(doc(db, 'playerStats', d.id)));
      await Promise.all(deletePromises);

      const restorePromises = backupSnap.docs.map(d => setDoc(doc(db, 'playerStats', d.id), d.data()));
      await Promise.all(restorePromises);

      playSound('reset');
      showToast("⏪ Pre-migration database backup successfully restored!", "success");
      loadHallOfFame();
    } catch (e) {
      console.error("[MIGRATION ROLLBACK] Error:", e);
      showToast("Rollback failed: " + e.message, "error");
    } finally {
      setLoadingMigration(false);
    }
  }, [loadHallOfFame, playSound, showToast]);

  // --- LEGACY DATA SCAVENGER ---
  const uploadLegacyData = useCallback(async () => {
    showToast('Scanning browser memory for old data...', 'info');
    const keysToCheck = ['fiveCardsState', 'gameState', '5cardzz', 'cardGameHistory', 'gameData', 'players'];
    let found = false;
    for (const key of keysToCheck) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        
        const legacyPlayers = parsed.players || parsed;
        if (!Array.isArray(legacyPlayers) && !parsed.players) continue;
        const allHistory = parsed.allTimeHistory || parsed.history || [];
        if (allHistory.length === 0 && (!parsed.players || parsed.players.length === 0)) continue;
        
        found = true;
        
        // Upload as a legacy archive document
        await setDoc(doc(db, 'legacyData', `import_${Date.now()}`), {
          source: key,
          importedAt: serverTimestamp(),
          rawData: JSON.stringify(parsed).substring(0, 900000), 
          playerCount: parsed.players?.length || 0,
          historyCount: allHistory.length
        });
        
      } catch (e) {
        console.warn('[LEGACY] Could not parse key:', key, e);
      }
    }
    if (!found) {
      showToast('No old game data found in browser memory.', 'info');
    } else {
      showToast('📤 Scan complete! Browser backups archived to cloud.', 'success');
    }
  }, [showToast]);

  // --- THEME MUTATION ---
  const changeTheme = useCallback((newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('5cardzz_theme', newTheme);
    document.body.setAttribute('data-theme', newTheme);
  }, []);

  return (
    <GameStateContext.Provider value={{
      players,
      history,
      gameActive,
      eliminationScore,
      nextPlayerId,
      soundEnabled,
      setSoundEnabled,
      theme,
      changeTheme,
      roomId,
      isHost,
      guestName,
      guestPlayerId,
      guestModalOpen,
      setGuestModalOpen,
      reactions,
      sendReaction,
      confirmGuestName,
      toasts,
      showToast,
      allTimeHistory,
      hallOfFame,
      loadingHallOfFame,
      syncStatsFromAllRooms,
      loadHallOfFame,
      uploadLegacyData,
      addPlayer,
      deletePlayer,
      startGame,
      submitRound,
      undoRound,
      editRoundScore,
      resetGame,
      rematch,
      createRoom,
      joinRoom,
      leaveRoom,
      showSummaryModal,
      setShowSummaryModal,
      matchSummaryData,
      triggerConfetti,
      playSound,
      groqAnalysis,
      loadingGroq,
      fetchGroqAnalysis,
      setGroqAnalysis,
      migrationDryRun,
      setMigrationDryRun,
      loadingMigration,
      runMigrationDryRun,
      executeMigration,
      rollbackStatsMigration
    }}>
      {children}
    </GameStateContext.Provider>
  );
}

export function useGameState() {
  const context = useContext(GameStateContext);
  if (!context) {
    throw new Error('useGameState must be used within a GameStateProvider');
  }
  return context;
}
