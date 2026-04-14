import React from 'react';

export function HUD({ score, pairs, timer, combo }: { score: number, pairs: number, timer: number, combo: number }) {
  return (
    <div className="hud">
      <div className="hud-box">
        <span className="label">SCORE</span>
        <span className="value">{score}</span>
      </div>
      <div className="hud-box">
        <span className="label">PAIRS</span>
        <span className="value">{pairs}</span>
      </div>
      <div className="hud-box">
        <span className="label">TIME</span>
        <span className="value">{timer}s</span>
      </div>
      <div className="hud-box">
        <span className="label">COMBO</span>
        <span className="value">x{combo}</span>
      </div>
    </div>
  );
}
