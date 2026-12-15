import React, { useState } from 'react';
import { BookOpen, CheckCircle2, ChevronRight, Library, Play, Swords } from 'lucide-react';
import { LESSONS, PHASE_META, type LessonNode, type LessonPhase } from '../data/lessons';
import { ECO_OPENINGS } from '../data/openings';
import { CoachAvatar } from './CoachAvatars';

interface LearnRoadmapProps {
  completedLessons: string[];
  onStartLesson: (lesson: LessonNode) => void;
  onPlayCoach: () => void;
  onLoadOpeningInAnalysis: (movesLine: string, openingName: string) => void;
}

const PHASES: LessonPhase[] = ['fundamentals', 'tactics', 'strategy', 'endgames'];

export const LearnRoadmap: React.FC<LearnRoadmapProps> = ({
  completedLessons,
  onStartLesson,
  onPlayCoach,
  onLoadOpeningInAnalysis,
}) => {
  const [showOpeningCatalog, setShowOpeningCatalog] = useState(false);

  const nextUnfinishedLesson =
    LESSONS.find((l) => !completedLessons.includes(l.id)) ?? LESSONS[0];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      {/* Left: Coach Greeting + 4-Phase Interactive Skill Tree */}
      <div className="space-y-6">
        {/* Coach Greeting Bubble */}
        <div className="flex items-start gap-3.5 rounded-2xl border border-slate-800 bg-[#21242b] p-4 shadow-lg">
          <div className="shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-[#16181d] shadow-md">
            <CoachAvatar coachId="maya" size={60} />
          </div>
          <div className="relative flex-1 rounded-xl bg-white px-4 py-3 text-sm text-slate-900 shadow-md">
            <span
              className="absolute top-5 -left-1.5 h-3 w-3 rotate-45 bg-white"
              aria-hidden="true"
            />
            <p className="font-bold text-slate-900">
              {nextUnfinishedLesson.coachGreeting}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Recommended next: <span className="font-semibold">{nextUnfinishedLesson.title}</span>
            </p>
          </div>
        </div>

        {/* Opening Catalog Modal/Drawer if toggled */}
        {showOpeningCatalog && (
          <div className="rounded-2xl border border-slate-700 bg-[#21242b] p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-extrabold text-slate-100">
                  ECO Opening Catalog ({ECO_OPENINGS.length} Lines)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOpeningCatalog(false)}
                className="rounded-lg bg-[#16181d] px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {ECO_OPENINGS.slice(0, 24).map((op, i) => (
                <button
                  key={`${op.eco}-${i}`}
                  type="button"
                  onClick={() => onLoadOpeningInAnalysis(op.moves, op.name)}
                  className="flex flex-col rounded-lg border border-slate-800 bg-[#16181d] p-2.5 text-left transition hover:border-[#81b64c]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{op.name}</span>
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                      {op.eco}
                    </span>
                  </div>
                  <span className="mt-1 font-mono text-[11px] text-slate-400">{op.moves}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4-Phase Roadmap Tree */}
        <div className="space-y-6">
          {PHASES.map((phase) => {
            const meta = PHASE_META[phase];
            const phaseLessons = LESSONS.filter((l) => l.phase === phase);

            return (
              <div
                key={phase}
                className="rounded-2xl border border-slate-800 bg-[#21242b] p-5"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3
                      className="text-sm font-extrabold uppercase tracking-wider"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">{meta.description}</p>
                  </div>
                  <span className="rounded-full bg-[#16181d] px-2.5 py-1 font-mono text-xs font-bold text-slate-300">
                    {phaseLessons.filter((l) => completedLessons.includes(l.id)).length} /{' '}
                    {phaseLessons.length}
                  </span>
                </div>

                {/* Connected Skill Nodes */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {phaseLessons.map((lesson) => {
                    const done = completedLessons.includes(lesson.id);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => onStartLesson(lesson)}
                        className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                          done
                            ? 'border-[#81b64c]/60 bg-[#81b64c]/10'
                            : 'border-slate-700/80 bg-[#262930] hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#16181d] text-xl shadow-inner">
                            {lesson.icon}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-slate-100">
                                {lesson.title}
                              </span>
                              {done && (
                                <CheckCircle2 className="h-4 w-4 text-[#81b64c]" />
                              )}
                            </div>
                            <p className="text-xs text-slate-400">{lesson.subtitle}</p>
                            <span className="mt-1 inline-block text-[10px] font-semibold text-slate-500">
                              {lesson.challenges.length} Challenges
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Interactive Quick Menu */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-4 shadow-xl">
          <h3 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Quick Menu
          </h3>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onStartLesson(nextUnfinishedLesson)}
              className="flex w-full items-center justify-between rounded-xl bg-[#81b64c] px-4 py-3 text-sm font-extrabold text-slate-950 shadow-md transition hover:bg-[#8ec458]"
            >
              <span className="flex items-center gap-2">
                <Play className="h-4 w-4" />
                Next Lesson
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onPlayCoach}
              className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#262930] px-4 py-3 text-sm font-bold text-slate-100 transition hover:border-slate-500"
            >
              <span className="flex items-center gap-2.5">
                <Swords className="h-4 w-4 text-[#81b64c]" />
                Play Coach
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => setShowOpeningCatalog((s) => !s)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#262930] px-4 py-3 text-sm font-bold text-slate-100 transition hover:border-slate-500"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 text-amber-400" />
                Learn an Opening
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => onStartLesson(LESSONS[0])}
              className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#262930] px-4 py-3 text-sm font-bold text-slate-100 transition hover:border-slate-500"
            >
              <span className="flex items-center gap-2.5">
                <Library className="h-4 w-4 text-sky-400" />
                Lesson Library
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
