import React from 'react';
import { Award, BarChart3, Flame, Target } from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CLASSIFICATION_META } from '../engine/coachEngine';
import type { MistakeDrillItem, SavedGameRecord } from '../types/chess';

interface InsightsViewProps {
  savedGames: SavedGameRecord[];
  drills: MistakeDrillItem[];
  playerElo: number;
  completedLessonsCount: number;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  savedGames,
  drills,
  playerElo,
  completedLessonsCount,
}) => {
  const avgAccuracy =
    savedGames.length > 0
      ? Math.round(
          (savedGames.reduce((s, g) => s + g.whiteAccuracy, 0) / savedGames.length) * 10
        ) / 10
      : 0;

  const chartData = [...savedGames]
    .reverse()
    .map((g, i) => ({
      game: `#${i + 1}`,
      accuracy: g.whiteAccuracy,
      matchup: `${g.whiteName} vs ${g.blackName}`,
    }));

  const mistakeCounts = {
    blunder: drills.filter((d) => d.classification === 'blunder').length,
    mistake: drills.filter((d) => d.classification === 'mistake').length,
    miss: drills.filter((d) => d.classification === 'miss').length,
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#21242b] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <Flame className="h-4 w-4 text-amber-400" />
            Estimated Rating
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-100">{playerElo}</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#21242b] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <BarChart3 className="h-4 w-4 text-[#81b64c]" />
            Avg. Accuracy
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#a7dc72]">
            {savedGames.length > 0 ? `${avgAccuracy}%` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#21242b] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <Award className="h-4 w-4 text-sky-400" />
            Lessons Completed
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-100">
            {completedLessonsCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#21242b] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <Target className="h-4 w-4 text-[#eb6150]" />
            Saved Mistake Drills
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-100">{drills.length}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        {/* Accuracy Trend Chart */}
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-5">
          <h3 className="mb-3 text-sm font-extrabold text-slate-100">
            Accuracy Trend Across Reviewed Games
          </h3>
          {chartData.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-500">
              Review at least one game to populate your accuracy trend chart.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <XAxis dataKey="game" stroke="#64748b" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#16181d',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    stroke="#81b64c"
                    fill="#81b64c"
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Tactical Weakness Breakdown */}
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-5">
          <h3 className="mb-3 text-sm font-extrabold text-slate-100">
            Tactical Weakness Breakdown
          </h3>
          <div className="space-y-3">
            {(['blunder', 'mistake', 'miss'] as const).map((key) => {
              const meta = CLASSIFICATION_META[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl bg-[#16181d] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-6 w-7 items-center justify-center rounded font-extrabold"
                      style={{ color: meta.color, backgroundColor: meta.bgColor }}
                    >
                      {meta.symbol}
                    </span>
                    <span className="font-bold text-slate-200">{meta.label}s</span>
                  </div>
                  <span className="font-mono text-sm font-extrabold text-slate-100">
                    {mistakeCounts[key]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
