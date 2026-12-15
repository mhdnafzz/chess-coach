import React from 'react';
import { Award, Layers } from 'lucide-react';
import { CLASSIFICATION_META } from '../engine/coachEngine';
import type { GameReviewStats, MoveClassification } from '../types/chess';
import { CoachAvatar } from './CoachAvatars';

interface GameReviewSummaryProps {
  stats: GameReviewStats;
  whiteName: string;
  blackName: string;
}

const ORDERED_CLASSIFICATIONS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const GameReviewSummary: React.FC<GameReviewSummaryProps> = ({
  stats,
  whiteName,
  blackName,
}) => {
  const inferCoachId = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('maya')) return 'maya';
    if (n.includes('elena')) return 'elena';
    if (n.includes('viktor')) return 'viktor';
    if (n.includes('magnus')) return 'magnus';
    if (n.includes('adaptive')) return 'adaptive';
    return 'david';
  };

  return (
    <div className="space-y-4">
      {/* Accuracy & Estimated Rating Card */}
      <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
        <div className="mb-3 flex items-center gap-2">
          <Award className="h-4 w-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Game Review Report
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* White */}
          <div className="rounded-lg border border-slate-700/70 bg-[#0f1115] p-3">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0 overflow-hidden rounded-xl border border-slate-600">
                <CoachAvatar coachId={inferCoachId(whiteName)} size={56} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-xs border border-slate-500 bg-slate-100" />
                  <span className="truncate text-xs font-bold text-slate-200">{whiteName}</span>
                </div>
                <span className="mt-1 block text-xl font-extrabold text-emerald-400">
                  {stats.whiteAccuracy.toFixed(1)}%
                </span>
                <span className="text-[11px] font-semibold text-amber-400">
                  Est. {stats.whiteEstimatedElo}
                </span>
              </div>
            </div>
          </div>

          {/* Black */}
          <div className="rounded-lg border border-slate-700/70 bg-[#0f1115] p-3">
            <div className="flex items-center gap-2.5">
              <div className="shrink-0 overflow-hidden rounded-xl border border-slate-600">
                <CoachAvatar coachId={inferCoachId(blackName)} size={56} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-xs border border-slate-600 bg-slate-800" />
                  <span className="truncate text-xs font-bold text-slate-200">{blackName}</span>
                </div>
                <span className="mt-1 block text-xl font-extrabold text-emerald-400">
                  {stats.blackAccuracy.toFixed(1)}%
                </span>
                <span className="text-[11px] font-semibold text-amber-400">
                  Est. {stats.blackEstimatedElo}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Phase Grades */}
        <div className="mt-3 rounded-lg border border-slate-800 bg-[#0f1115] p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            <span>Phase Grades</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {(['opening', 'middlegame', 'endgame'] as const).map((phase) => (
              <div key={phase} className="rounded-md bg-[#181b20] p-2">
                <div className="text-[10px] font-semibold uppercase text-slate-400">{phase}</div>
                <div className="mt-1 flex items-center justify-center gap-2 font-bold">
                  <span className="text-slate-100">{stats.whitePhases[phase].grade}</span>
                  <span className="text-slate-600">/</span>
                  <span className="text-slate-300">{stats.blackPhases[phase].grade}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Classification Breakdown Table */}
      <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
          Move Classifications
        </h3>
        <div className="space-y-1">
          <div className="grid grid-cols-[1fr_44px_44px] px-2 pb-1 text-[11px] font-semibold text-slate-500">
            <span>Category</span>
            <span className="text-center">W</span>
            <span className="text-center">B</span>
          </div>
          {ORDERED_CLASSIFICATIONS.map((cls) => {
            const meta = CLASSIFICATION_META[cls];
            const wCount = stats.counts.w[cls];
            const bCount = stats.counts.b[cls];
            return (
              <div
                key={cls}
                className="grid grid-cols-[1fr_44px_44px] items-center rounded-md px-2 py-1 text-xs hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex h-5 w-6 items-center justify-center rounded text-[11px] font-bold"
                    style={{
                      color: meta.color,
                      backgroundColor: meta.bgColor,
                    }}
                  >
                    {meta.symbol}
                  </span>
                  <span className="font-medium text-slate-200">{meta.label}</span>
                </div>
                <span className="text-center font-mono font-semibold text-slate-200">
                  {wCount}
                </span>
                <span className="text-center font-mono font-semibold text-slate-400">
                  {bCount}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
