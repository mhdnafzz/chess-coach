import React from 'react';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CLASSIFICATION_META, evalToWinPct, formatEval } from '../engine/coachEngine';
import type { AnalyzedMove } from '../types/chess';

interface EvalGraphProps {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

export const EvalGraph: React.FC<EvalGraphProps> = ({
  moves,
  currentPly,
  onSelectPly,
}) => {
  if (moves.length === 0) return null;

  const data = [
    {
      ply: 0,
      label: 'Start',
      advantage: 0,
      evalText: '0.0',
      classification: null as string | null,
    },
    ...moves.map((m) => {
      const whiteWin = evalToWinPct(m.evalAfter, 'w');
      return {
        ply: m.ply,
        label: `${m.moveNumber}${m.color === 'w' ? '.' : '...'}${m.san}`,
        advantage: Math.round((whiteWin - 50) * 10) / 10,
        evalText: formatEval(m.evalAfter),
        classification: m.classification,
      };
    }),
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-[#181b20] p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Advantage Graph
        </span>
        <span className="text-[11px] text-slate-500">Click any point to jump</span>
      </div>
      <div className="h-32 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 4, right: 4, left: -28, bottom: 0 }}
            onClick={(state) => {
              if (state && typeof state.activeTooltipIndex === 'number') {
                const point = data[state.activeTooltipIndex];
                if (point) onSelectPly(point.ply);
              }
            }}
          >
            <defs>
              <linearGradient id="evalSplitFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8fafc" stopOpacity={0.75} />
                <stop offset="50%" stopColor="#94a3b8" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#0f172a" stopOpacity={0.85} />
              </linearGradient>
            </defs>
            <XAxis dataKey="ply" hide />
            <YAxis domain={[-50, 50]} ticks={[-50, 0, 50]} hide />
            <ReferenceLine y={0} stroke="#334155" strokeDasharray="3 3" />
            {currentPly > 0 && (
              <ReferenceLine x={currentPly} stroke="#10b981" strokeWidth={2} />
            )}
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const d = payload[0].payload;
                const meta = d.classification
                  ? CLASSIFICATION_META[d.classification as keyof typeof CLASSIFICATION_META]
                  : null;
                return (
                  <div className="rounded-lg border border-slate-700 bg-[#0f1115] px-2.5 py-1.5 text-xs shadow-xl">
                    <div className="flex items-center gap-2 font-semibold text-slate-100">
                      <span>{d.label}</span>
                      <span className="font-mono text-emerald-400">{d.evalText}</span>
                    </div>
                    {meta && (
                      <div className="mt-0.5 text-[11px]" style={{ color: meta.color }}>
                        {meta.symbol} {meta.label}
                      </div>
                    )}
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="advantage"
              stroke="#cbd5e1"
              strokeWidth={1.75}
              fill="url(#evalSplitFill)"
              isAnimationActive={false}
              activeDot={{ r: 5, fill: '#10b981', stroke: '#0f1115', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
