export function computeAnalytics(players, history, eliminationScore, guestPlayerId, isHost) {
  const roundsPlayed = history.length;
  const activePlayers = players.filter(p => !p.eliminated);
  
  if (activePlayers.length === 0) return { data: {}, insights: [] };

  const data = {};
  activePlayers.forEach(p => {
    const avg = roundsPlayed > 0 ? (p.score / roundsPlayed) : 0;
    const dist = eliminationScore - p.score;
    let roundsLeft = '∞';
    if (avg > 0) roundsLeft = Math.max(0, Math.ceil(dist / avg));
    
    let risk = 'Low Risk', riskColor = '#86efac';
    if (dist <= 15) { risk = 'Critical'; riskColor = '#ef4444'; }
    else if (dist <= 35) { risk = 'High Risk'; riskColor = '#f97316'; }
    else if (dist <= 60) { risk = 'Medium Risk'; riskColor = '#eab308'; }
    
    const recentScores = (p.roundScores || []).slice(-3);
    const recentTotal = recentScores.reduce((a, b) => a + b, 0);
    let pType = 'Consistent Player';
    if (recentTotal >= 30) pType = 'Danger Player';
    else if (recentTotal <= 5 && avg > 10) pType = 'Comeback King';
    else if (avg > 15) pType = 'Aggressive Player';
    else if (avg < 5) pType = 'Safe Player';

    const baseProb = Math.max(0.1, 100 - p.score + (dist / eliminationScore) * 50);
    data[p.id] = { avg: avg.toFixed(1), dist, roundsLeft, risk, riskColor, pType, baseProb };
  });
  
  const totalProb = activePlayers.reduce((sum, p) => sum + (data[p.id]?.baseProb || 0), 0);
  activePlayers.forEach(p => {
    if (data[p.id]) {
      data[p.id].winProb = totalProb > 0 
        ? ((data[p.id].baseProb / totalProb) * 100).toFixed(0) + '%' 
        : '--%';
    }
  });

  // --- COMPUTE INSIGHTS ---
  const insights = [];

  if (roundsPlayed === 0) {
    insights.push({ 
      priority: 0, 
      type: 'info', 
      icon: '🎲', 
      msg: 'Game is live! First round underway — may the best player survive!' 
    });
  } else {
    const sorted = [...activePlayers].sort((a, b) => a.score - b.score);
    const leader = sorted[0];
    const mostDanger = sorted[sorted.length - 1];

    // 1. Critical and danger zones
    activePlayers.forEach(p => {
      const d = data[p.id];
      if (!d) return;
      if (d.dist <= 8) {
        insights.push({ 
          priority: 10, 
          type: 'danger', 
          icon: '🚨', 
          msg: `<strong>${p.name}</strong> is only <strong>${d.dist} pts</strong> from elimination — one big round and they're gone!` 
        });
        insights.push({ 
          priority: 9, 
          type: 'tip', 
          icon: '🎯', 
          msg: `<strong>Tactical move:</strong> Focus high points on <strong>${p.name}</strong> right now to finish the job!` 
        });
      } else if (d.dist <= 15) {
        insights.push({ 
          priority: 8, 
          type: 'danger', 
          icon: '⚠️', 
          msg: `<strong>${p.name}</strong> is dangerously close! Only <strong>${d.dist} pts</strong> from being eliminated.` 
        });
        insights.push({ 
          priority: 7, 
          type: 'tip', 
          icon: '💡', 
          msg: `<strong>Tip:</strong> Push <strong>${p.name}</strong> over the edge — a few more points and they're out!` 
        });
      }
    });

    // 2. Pace prediction
    activePlayers.forEach(p => {
      const d = data[p.id];
      if (!d) return;
      if (typeof d.roundsLeft === 'number' && d.roundsLeft <= 2 && d.dist > 10) {
        insights.push({ 
          priority: 7, 
          type: 'warning', 
          icon: '⏳', 
          msg: `At this pace, <strong>${p.name}</strong> will be eliminated in just <strong>${d.roundsLeft} more round(s)</strong>!` 
        });
      }
    });

    // 3. Momentum
    activePlayers.forEach(p => {
      const s = p.roundScores || [];
      if (s.length >= 3) {
        const last3 = s.slice(-3);
        if (last3[0] < last3[1] && last3[1] < last3[2]) {
          insights.push({ 
            priority: 6, 
            type: 'warning', 
            icon: '📈', 
            msg: `<strong>${p.name}</strong> is on fire — scored <strong>${last3.join(' → ')}</strong> in the last 3 rounds!` 
          });
        }
        if (last3[0] > last3[1] && last3[1] > last3[2] && data[p.id]?.dist > 30) {
          insights.push({ 
            priority: 3, 
            type: 'info', 
            icon: '📉', 
            msg: `<strong>${p.name}</strong> is cooling off (<strong>${last3.join(' → ')}</strong>). A comeback strategy?` 
          });
        }
      }
    });

    // 4. Last round highlights
    if (history.length > 0) {
      const lastRound = history[history.length - 1];
      const roundEntries = activePlayers
        .map(p => ({ name: p.name, score: lastRound.scores[p.id] || 0 }))
        .sort((a, b) => b.score - a.score);
      const topScorer = roundEntries[0];
      const zeros = roundEntries.filter(p => p.score === 0);

      if (topScorer && topScorer.score > 0) {
        insights.push({ 
          priority: 4, 
          type: 'info', 
          icon: '🔥', 
          msg: `Round ${history.length} top scorer: <strong>${topScorer.name}</strong> with <strong>+${topScorer.score} pts</strong>!` 
        });
      }
      if (zeros.length > 0) {
        const names = zeros.map(z => `<strong>${z.name}</strong>`).join(' & ');
        insights.push({ 
          priority: 3, 
          type: 'info', 
          icon: '🥷', 
          msg: `${names} scored zero last round — pure stealth mode!` 
        });
      }
    }

    // 5. Leader tactics
    if (leader && data[leader.id]) {
      const d = data[leader.id];
      const winP = parseInt(d.winProb) || 0;
      if (d.dist >= 60 && roundsPlayed >= 2) {
        insights.push({ 
          priority: 5, 
          type: 'tip', 
          icon: '🛡️', 
          msg: `<strong>${leader.name}</strong> is sitting comfortably safe. Everyone should target them to shake things up!` 
        });
      }
      if (winP >= 55) {
        insights.push({ 
          priority: 6, 
          type: 'warning', 
          icon: '👑', 
          msg: `<strong>${leader.name}</strong> has a <strong>${d.winProb}</strong> chance of winning — they're dominating! Act fast!` 
        });
      }
    }

    // 6. Close race
    if (activePlayers.length >= 2) {
      const scores = activePlayers.map(p => p.score);
      const spread = Math.max(...scores) - Math.min(...scores);
      if (spread <= 8 && roundsPlayed >= 2) {
        insights.push({ 
          priority: 5, 
          type: 'info', 
          icon: '⚡', 
          msg: `It's a photo finish! All players within <strong>${spread} pts</strong> of each other — this round could change everything!` 
        });
      }
    }

    // 7. General dangerous player warning
    if (mostDanger && data[mostDanger.id] && data[mostDanger.id].dist <= 25 && data[mostDanger.id].dist > 15) {
      const d = data[mostDanger.id];
      insights.push({ 
        priority: 6, 
        type: 'warning', 
        icon: '😬', 
        msg: `<strong>${mostDanger.name}</strong> is in the danger zone — <strong>${d.dist} pts</strong> left before elimination!` 
      });
    }

    // 8. Player type alerts
    activePlayers.forEach(p => {
      const d = data[p.id];
      if (!d) return;
      if (d.pType === 'Aggressive Player') {
        insights.push({ 
          priority: 3, 
          type: 'warning', 
          icon: '💥', 
          msg: `<strong>${p.name}</strong> plays aggressively (~${d.avg} pts/round avg). They'll burn themselves out!` 
        });
      }
      if (d.pType === 'Comeback King') {
        insights.push({ 
          priority: 4, 
          type: 'info', 
          icon: '🔄', 
          msg: `<strong>${p.name}</strong> slowed down recently but has a high average — a comeback is brewing!` 
        });
      }
    });

    // Fallback
    if (insights.length === 0) {
      insights.push({ 
        priority: 0, 
        type: 'info', 
        icon: '⚖️', 
        msg: 'The game is perfectly balanced. Who breaks first?' 
      });
    }

    // 9. Personalized tips based on profile
    const myPlayerId = guestPlayerId || (isHost && activePlayers.length > 0 ? activePlayers[0].id : null);
    if (myPlayerId) {
      const me = activePlayers.find(p => p.id === myPlayerId);
      if (me && data[me.id]) {
        const myData = data[me.id];
        if (myData.dist <= 15) {
          insights.push({ 
            priority: 100, 
            type: 'danger', 
            icon: '🚨', 
            msg: `<strong>Personal Tip (${me.name}):</strong> You are in critical danger (${myData.dist} pts left)! Play it extremely safe this round!` 
          });
        } else if (myData.pType === 'Aggressive Player') {
          insights.push({ 
            priority: 100, 
            type: 'warning', 
            icon: '💥', 
            msg: `<strong>Personal Tip (${me.name}):</strong> You're taking too many points (${myData.avg} avg). Try to keep your score low.` 
          });
        } else if (leader && leader.id === me.id) {
          insights.push({ 
            priority: 100, 
            type: 'info', 
            icon: '🛡️', 
            msg: `<strong>Personal Tip (${me.name}):</strong> You are the safest player right now. Keep playing smart and don't take risks!` 
          });
        } else if (mostDanger && mostDanger.id !== me.id) {
          insights.push({ 
            priority: 100, 
            type: 'tip', 
            icon: '🎯', 
            msg: `<strong>Personal Tip (${me.name}):</strong> Target <strong>${mostDanger.name}</strong> to eliminate them quickly and improve your chances.` 
          });
        }
      }
    }
  }

  // Sort and return top 3 insights
  const finalInsights = insights.sort((a, b) => b.priority - a.priority).slice(0, 3);
  return { data, insights: finalInsights };
}
