import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, Eye, RotateCcw, Target, Trash2 } from 'lucide-react';
import type { Arrow } from 'react-chessboard';
import { CLASSIFICATION_META } from '../engine/coachEngine';
import type { MistakeDrillItem } from '../types/chess';
import { BoardView } from './BoardView';

interface MistakesDrillProps {
  drills: MistakeDrillItem[];
  onRecordAttempt: (id: string, solved: boolean) => void;
  onRemoveDrill: (id: string) => void;
  onGoToReview: () => void;
}

export const MistakesDrill: React.FC<MistakesDrillProps> = ({
  drills,
  onRecordAttempt,
  onRemoveDrill,
  onGoToReview,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [status, setStatus] = useState<'playing' | 'wrong' | 'solved'>('playing');
  const [showSolution, setShowSolution] = useState(false);

  const safeIdx = drills.length > 0 ? Math.min(selectedIdx, drills.length - 1) : 0;
  const current = drills[safeIdx] ?? null;

  const solvedFen = useMemo(() => {
    if (!current || status !== 'solved') return current?.fen ?? new Chess().fen();
    try {
      const c = new Chess(current.fen);
      c.move({
        from: current.bestMoveUci.slice(0, 2),
        to: current.bestMoveUci.slice(2, 4),
        promotion: current.bestMoveUci[4],
      });
      return c.fen();
    } catch {
      return current.fen;
    }
  }, [current, status]);

  const arrows: Arrow[] = useMemo(() => {
    if (!current || !showSolution) return [];
    return [
      {
        startSquare: current.bestMoveUci.slice(0, 2),
        endSquare: current.bestMoveUci.slice(2, 4),
        color: '#10b981',
      },
    ];
  }, [current, showSolution]);

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (!current || status === 'solved') return false;
    const uci = `${from}${to}${promotion ?? ''}`;
    // Validate legality first
    try {
      const chess = new Chess(current.fen);
      const move = chess.move({ from, to, promotion });
      if (!move) return false;
    } catch {
      return false;
    }

    if (uci === current.bestMoveUci || uci.slice(0, 4) === current.bestMoveUci.slice(0, 4)) {
      setStatus('solved');
      onRecordAttempt(current.id, true);
      return true;
    } else {
      setStatus('wrong');
      onRecordAttempt(current.id, false);
      return false;
    }
  };

  const selectDrill = (idx: number) => {
    setSelectedIdx(idx);
    setStatus('playing');
    setShowSolution(false);
  };

  if (drills.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-800 bg-[#181b20] p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
          <Target className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-100">No Mistake Drills Saved Yet</h2>
        <p className="mt-2 text-sm text-slate-400">
          Every Mistake, Miss, and Blunder from your reviewed games is automatically saved here as an interactive puzzle so you can master your weak spots.
        </p>
        <button
          type="button"
          onClick={onGoToReview}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Analyze a Game in Review
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const meta = current ? CLASSIFICATION_META[current.classification] : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]">
      {/* Left: Board */}
      <div className="space-y-3">
        <BoardView
          fen={status === 'solved' ? solvedFen : current.fen}
          orientation={current.playerColor === 'w' ? 'white' : 'black'}
          interactive={status !== 'solved'}
          playerColor={current.playerColor}
          onMove={handleMove}
          arrows={arrows}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#181b20] px-4 py-3">
          <div className="text-xs text-slate-400">
            Puzzle <span className="font-bold text-slate-200">{safeIdx + 1}</span> of{' '}
            <span className="font-bold text-slate-200">{drills.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSolution((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1115] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500/50"
            >
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              {showSolution ? 'Hide Hint' : 'Show Solution'}
            </button>
            <button
              type="button"
              onClick={() => selectDrill((safeIdx + 1) % drills.length)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Next Puzzle
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right: Coach & Drill List */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-100">
              Find the Best Move for {current.playerColor === 'w' ? 'White' : 'Black'}
            </span>
            {meta && (
              <span
                className="rounded-full border px-2.5 py-0.5 text-xs font-bold"
                style={{
                  color: meta.color,
                  backgroundColor: meta.bgColor,
                  borderColor: meta.borderColor,
                }}
              >
                {meta.symbol} Played {current.playedSan} ({meta.label})
              </span>
            )}
          </div>

          <div className="mt-3 rounded-lg border border-slate-700/70 bg-[#0f1115] p-3.5 text-sm">
            {status === 'solved' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Correct! {current.bestMoveSan} is the best move.</span>
                </div>
                <p className="text-xs text-slate-400">{current.explanation}</p>
                <button
                  type="button"
                  onClick={() => {
                    setStatus('playing');
                    setShowSolution(false);
                  }}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  Try again
                </button>
              </div>
            ) : status === 'wrong' ? (
              <p className="text-amber-300">
                Not the strongest move! Look closely at the threats and try again.
              </p>
            ) : (
              <p className="text-slate-300">
                In your game, you played <span className="font-mono text-rose-400">{current.playedSan}</span>. Can you find the stronger continuation?
              </p>
            )}
          </div>
        </div>

        {/* Saved Mistakes Queue */}
        <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            Your Mistake Bank ({drills.length})
          </h3>
          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {drills.map((d, idx) => {
              const dMeta = CLASSIFICATION_META[d.classification];
              const active = idx === safeIdx;
              return (
                <div
                  key={d.id}
                  onClick={() => selectDrill(idx)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                    active
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-800 bg-[#0f1115] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold"
                      style={{ color: dMeta.color, backgroundColor: dMeta.bgColor }}
                    >
                      {dMeta.symbol}
                    </span>
                    <div className="truncate">
                      <span className="font-semibold text-slate-200">
                        {d.playerColor === 'w' ? 'White' : 'Black'}: {d.playedSan}
                      </span>
                      {d.openingName && (
                        <span className="ml-2 text-slate-500">{d.openingName}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-slate-400">
                      {d.solvedCount > 0 ? `✓ ${d.solvedCount}` : 'Unsolved'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveDrill(d.id);
                      }}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Remove drill"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
