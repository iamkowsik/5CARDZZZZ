import React from 'react';
import { useGameState } from '../context/GameStateContext';

export default function Toast() {
  const { toasts } = useGameState();

  if (toasts.length === 0) return null;

  return (
    <div id="toastContainer">
      {toasts.map(toast => {
        const icon = toast.type === 'error' ? '❌' : toast.type === 'success' ? '✅' : 'ℹ️';
        return (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <span style={{ fontSize: '1.2em' }}>{icon}</span>
            <span>{toast.msg}</span>
          </div>
        );
      })}
    </div>
  );
}
