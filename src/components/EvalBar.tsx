import React from 'react';
import { evalToWinPct, formatEval } from '../engine/coachEngine';
import type { EvalScore } from '../types/chess';

interface EvalBarProps {
  score: EvalScore;
  orientation?: 'white' | 'black';
}

export const EvalBar: React.FC<EvalBarProps> = ({ score, orientation = 'white' }) => {
  const whitePct = evalToWinPct(score, 'w');
  const clampedWhitePct = Math.max(5, Math.min(95, whitePct));
  const label = formatEval(score);
  const whiteAdvantage = score.type === 'mate' ? score.value > 0 : score.value >= 0;

  const whiteHeight = `${clampedWhitePct}%`;

  return (
    <div
      className="relative flex h-full w-7 shrink-0 flex-col overflow-hidden rounded-lg border border-slate-700/80 bg-[#312e2b] select-none"
      title={`Evaluation: ${label}`}
    >
      {orientation === 'white' ? (
        <>
          <div className="flex-1 bg-[#312e2b] transition-all duration-300 ease-out" />
          <div
            className="w-full bg-[#ffffff] transition-all duration-300 ease-out"
            style={{ height: whiteHeight }}
          />
        </>
      ) : (
        <>
          <div
            className="w-full bg-[#ffffff] transition-all duration-300 ease-out"
            style={{ height: whiteHeight }}
          />
          <div className="flex-1 bg-[#312e2b] transition-all duration-300 ease-out" />
        </>
      )}

      <span
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-[9.5px] font-extrabold tracking-tight ${
          whiteAdvantage
            ? orientation === 'white'
              ? 'bottom-1.5 text-[#16181d]'
              : 'top-1.5 text-[#16181d]'
            : orientation === 'white'
            ? 'top-1.5 text-white'
            : 'bottom-1.5 text-white'
        }`}
      >
        {label}
      </span>
    </div>
  );
};
