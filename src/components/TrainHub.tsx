import React from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Crown,
  Flame,
  GraduationCap,
  Microscope,
  Puzzle,
  Swords,
  Target,
} from 'lucide-react';
import { CoachAvatar } from './CoachAvatars';

export type TrainDestination =
  | 'play'
  | 'roadmap'
  | 'analysis'
  | 'insights'
  | 'classroom'
  | 'endgames'
  | 'practice'
  | 'drills'
  | 'review';

interface TrainHubProps {
  onNavigate: (dest: TrainDestination) => void;
  completedLessonsCount: number;
  totalLessonsCount: number;
  drillsCount: number;
  reviewedGamesCount: number;
  playerElo: number;
}

export const TrainHub: React.FC<TrainHubProps> = ({
  onNavigate,
  completedLessonsCount,
  totalLessonsCount,
  drillsCount,
  reviewedGamesCount,
  playerElo,
}) => {
  const cards: Array<{
    id: TrainDestination;
    title: string;
    subtitle: string;
    badge?: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: 'play',
      title: 'Play Coach',
      subtitle: 'Interactive matches with live dual-bubble feedback, visual hints & takebacks.',
      badge: 'Live Engine',
      icon: <Swords className="h-5 w-5" />,
      accent: '#81b64c',
    },
    {
      id: 'roadmap',
      title: 'Courses & Roadmap',
      subtitle: 'Structured 4-phase skill tree from Fundamentals to Endgames.',
      badge: `${completedLessonsCount}/${totalLessonsCount} Done`,
      icon: <GraduationCap className="h-5 w-5" />,
      accent: '#38bdf8',
    },
    {
      id: 'analysis',
      title: 'Analysis Board',
      subtitle: 'Sandbox board with live Stockfish MultiPV lines, eval bar & move grading.',
      icon: <Microscope className="h-5 w-5" />,
      accent: '#10b981',
    },
    {
      id: 'insights',
      title: 'Insights & Stats',
      subtitle: 'Accuracy trends, estimated rating & tactical weakness breakdown.',
      badge: `${reviewedGamesCount} Games`,
      icon: <BarChart3 className="h-5 w-5" />,
      accent: '#f59e0b',
    },
    {
      id: 'classroom',
      title: 'Classroom / FEN Setup',
      subtitle: 'Load custom FEN positions, study openings, and practice board vision.',
      icon: <Compass className="h-5 w-5" />,
      accent: '#a855f7',
    },
    {
      id: 'endgames',
      title: 'Endgames',
      subtitle: 'Practice King+Pawn, King+Rook, and Two Bishops against Stockfish.',
      icon: <Crown className="h-5 w-5" />,
      accent: '#f97316',
    },
    {
      id: 'practice',
      title: 'Tactical Practice',
      subtitle: 'Solve interactive Forks, Pins, Skewers, and Checkmate challenges.',
      icon: <Puzzle className="h-5 w-5" />,
      accent: '#22d3ee',
    },
    {
      id: 'drills',
      title: 'My Mistakes Drills',
      subtitle: 'Replay positions where you made Mistakes or Blunders in past games.',
      badge: drillsCount > 0 ? `${drillsCount} Drills` : 'Auto-Saved',
      icon: <Target className="h-5 w-5" />,
      accent: '#eb6150',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#21242b] p-6 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-[#16181d] shadow-md">
            <CoachAvatar coachId="david" size={64} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#81b64c]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#a7dc72]">
                Personal Chess Coach • Stockfish 19
              </span>
              <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                <Flame className="h-3 w-3" />
                Est. Rating {playerElo}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold text-slate-100">
              Welcome to Your Chess Training Hub
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">
              Choose a module below to play with live coaching, study courses, or review your games.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('review')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#262930] px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-slate-500"
          >
            <BookOpen className="h-4 w-4 text-amber-400" />
            Game Review &amp; PGN
          </button>
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#81b64c] px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:bg-[#8ec458]"
          >
            <Swords className="h-4 w-4" />
            Play Coach Now
          </button>
        </div>
      </div>

      {/* 8-Card Training Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.id)}
            className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#21242b] p-4 text-left transition hover:-translate-y-0.5 hover:border-slate-600 hover:bg-[#262930]"
          >
            <div>
              <div className="flex items-center justify-between">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl border bg-[#16181d]"
                  style={{ borderColor: `${card.accent}55`, color: card.accent }}
                >
                  {card.icon}
                </div>
                {card.badge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: `${card.accent}22`,
                      color: card.accent,
                    }}
                  >
                    {card.badge}
                  </span>
                )}
              </div>
              <h3 className="mt-3.5 text-sm font-extrabold text-slate-100 group-hover:text-white">
                {card.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {card.subtitle}
              </p>
            </div>

            <div className="mt-4 flex items-center gap-1 text-[11px] font-bold text-[#81b64c] opacity-85 group-hover:opacity-100">
              <span>Open Module →</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
