import React, { useEffect, useRef, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import Chart from 'chart.js/auto';

export default function MomentumChart() {
  const { players, history, eliminationScore, playSound } = useGameState();
  const canvasRef = useRef(null);
  const fullscreenCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const fullscreenChartInstanceRef = useRef(null);

  const [drilldownRound, setDrilldownRound] = useState(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  // Prepare Chart Data
  const labels = ['Start', ...history.map(h => `R${h.round}`)];
  const colors = ['#fbbf24', '#3b82f6', '#ef4444', '#22c55e', '#a855f7', '#f97316', '#06b6d4', '#ec4899', '#84cc16', '#f59e0b'];
  const datasets = players.map((p, i) => {
    const color = colors[i % colors.length];
    let cumulative = 0;
    const data = [0, ...(p.roundScores || []).map(score => { cumulative += score; return cumulative; })];
    return {
      label: p.name,
      data,
      borderColor: color,
      backgroundColor: color + '22',
      tension: 0.3,
      fill: true
    };
  });

  // Effect for main chart
  useEffect(() => {
    if (!canvasRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    Chart.defaults.color = '#94a3b8';
    const ctx = canvasRef.current.getContext('2d');
    
    chartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: { 
            position: 'bottom', 
            labels: { usePointStyle: true, boxWidth: 8 } 
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            titleColor: '#fbbf24',
            bodyColor: '#f8fafc',
            borderColor: 'rgba(255,255,255,0.1)',
            borderWidth: 1,
            padding: 12,
            boxPadding: 6,
            usePointStyle: true
          }
        },
        scales: {
          y: { 
            beginAtZero: true, 
            max: eliminationScore, 
            grid: { color: 'rgba(255,255,255,0.05)' } 
          },
          x: { 
            grid: { color: 'rgba(255,255,255,0.05)' } 
          }
        },
        onClick: (evt, elements) => {
          if (!elements || elements.length === 0) return;
          const roundIdx = elements[0].index; // 0 = Start
          if (roundIdx === 0) {
            setDrilldownRound(null);
            return;
          }
          const round = history[roundIdx - 1];
          if (!round) return;

          // Gather round stats for drilldown
          const roundScores = players
            .filter(p => round.scores[p.id] !== undefined)
            .map(p => ({
              id: p.id,
              name: p.name,
              avatar: p.avatar || '🎮',
              addedScore: round.scores[p.id] || 0
            }))
            .sort((a, b) => b.addedScore - a.addedScore);

          setDrilldownRound({
            roundNum: round.round,
            timestamp: round.timestamp,
            scores: roundScores
          });
        },
        animation: { duration: 800, easing: 'easeOutQuart' }
      }
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [players, history, eliminationScore]);

  // Effect for fullscreen chart
  useEffect(() => {
    if (!fullscreenOpen || !fullscreenCanvasRef.current) return;

    if (fullscreenChartInstanceRef.current) {
      fullscreenChartInstanceRef.current.destroy();
    }

    const ctx = fullscreenCanvasRef.current.getContext('2d');
    
    const fsDatasets = datasets.map(ds => ({
      ...ds,
      pointRadius: 5,
      pointHoverRadius: 8
    }));

    fullscreenChartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: { labels, datasets: fsDatasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { 
            position: 'bottom', 
            labels: { usePointStyle: true, boxWidth: 10, color: '#94a3b8', font: { size: 13 } } 
          },
          tooltip: {
            mode: 'index',
            intersect: false,
            backgroundColor: 'rgba(15,23,42,0.97)',
            titleColor: '#fbbf24',
            bodyColor: '#f8fafc',
            borderColor: 'rgba(255,255,255,0.12)',
            borderWidth: 1,
            padding: 14,
            boxPadding: 6,
            usePointStyle: true
          }
        },
        scales: {
          y: { 
            beginAtZero: true, 
            max: eliminationScore, 
            grid: { color: 'rgba(255,255,255,0.07)' }, 
            ticks: { color: '#94a3b8' } 
          },
          x: { 
            grid: { color: 'rgba(255,255,255,0.07)' }, 
            ticks: { color: '#94a3b8' } 
          }
        },
        animation: { duration: 600, easing: 'easeOutQuart' }
      }
    });

    return () => {
      if (fullscreenChartInstanceRef.current) {
        fullscreenChartInstanceRef.current.destroy();
        fullscreenChartInstanceRef.current = null;
      }
    };
  }, [fullscreenOpen, players, history, eliminationScore]);

  const openFullscreen = () => {
    setFullscreenOpen(true);
    playSound('click');
  };

  const closeFullscreen = () => {
    setFullscreenOpen(false);
    playSound('click');
  };

  if (history.length === 0) {
    return (
      <div className="glass">
        <h2>📈 Momentum Chart</h2>
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <p>Play at least 1 round to view the momentum chart.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="glass" style={{ cursor: 'pointer' }} onClick={openFullscreen}>
        <h2 style={{ justifyContent: 'space-between' }}>
          <span>📈 Momentum Chart</span>
          <span style={{ fontSize: '0.8em', color: 'var(--text-muted)' }}>Tap to expand</span>
        </h2>
        <div style={{ position: 'relative', height: '300px', width: '100%', pointerEvents: 'none' }}>
          <canvas ref={canvasRef}></canvas>
        </div>
      </div>

      {/* Chart Drill-down Panel */}
      {drilldownRound && (
        <div id="chartDrilldown" style={{ display: 'block' }}>
          <h4 id="drilldownTitle">
            📊 Round {drilldownRound.roundNum} — {drilldownRound.timestamp}
          </h4>
          <div id="drilldownContent">
            {drilldownRound.scores.map(item => (
              <div 
                key={item.id}
                style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}
              >
                <span style={{ fontWeight: 600 }}>{item.avatar} {item.name}</span>
                <span style={{ color: 'var(--accent-primary)', fontWeight: 800 }}>+{item.addedScore} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen Chart Modal */}
      {fullscreenOpen && (
        <div id="chartModal" className="active">
          <header>
            <h2 style={{ color: 'var(--accent-primary)', margin: 0, fontSize: '1.4em' }}>📈 Momentum Analysis</h2>
            <button className="btn-secondary btn-small" onClick={closeFullscreen}>✕ Close</button>
          </header>
          <div className="chart-body">
            <canvas ref={fullscreenCanvasRef}></canvas>
          </div>
        </div>
      )}
    </>
  );
}
