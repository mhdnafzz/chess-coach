import React from 'react';
import {
  BookOpen,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
} from 'lucide-react';
import { CLASSIFICATION_META, formatEval } from '../engine/coachEngine';
import type { AnalyzedMove } from '../types/chess';
import { CoachAvatar } from './CoachAvatars';

interface CoachPanelProps {
  mode: 'play' | 'review' | 'drill';
  move: AnalyzedMove | null;
  isThinking?: boolean;
  openingName?: string;
  hintLevel?: 0 | 1 | 2;
  onRequestHint?: () => void;
  canTakeBack?: boolean;
  onTakeBack?: () => void;
  isFollowUpPlaying?: boolean;
  onToggleFollowUp?: () => void;
  isRetrying?: boolean;
  retryStatus?: 'idle' | 'wrong' | 'correct';
  onStartRetry?: () => void;
  onCancelRetry?: () => void;
}

const MOTIF_LABELS: Record<string, string> = {
  hanging_piece: 'Hanging Piece',
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  missed_mate: 'Missed Mate',
  walked_into_mate: 'Walked Into Mate',
  lost_exchange: 'Lost Exchange',
  material_drop: 'Material Drop',
  sacrifice: 'Sacrifice',
  only_move: 'Only Move',
  early_queen: 'Early Queen',
  neglected_castling: 'King Safety',
  checkmate: 'Checkmate',
};

export const CoachPanel: React.FC<CoachPanelProps> = ({
  mode,
  move,
  isThinking = false,
  openingName,
  hintLevel = 0,
  onRequestHint,
  canTakeBack = false,
  onTakeBack,
  isFollowUpPlaying = false,
  onToggleFollowUp,
  isRetrying = false,
  retryStatus = 'idle',
  onStartRetry,
  onCancelRetry,
}) => {
  const meta = move ? CLASSIFICATION_META[move.classification] : null;
  const isBadMove =
    move &&
    (move.classification === 'inaccuracy' ||
      move.classification === 'mistake' ||
      move.classification === 'miss' ||
      move.classification === 'blunder');

  return (
    <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="relative shrink-0 overflow-hidden rounded-xl border border-emerald-500/40 bg-[#16181d]">
          <CoachAvatar coachId="david" size={44} />
          <span
            className={`absolute right-0.5 bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#181b20] ${
              isThinking ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'
            }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-100">Coach Arthur</span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                Stockfish Engine
              </span>
            </div>

            {move && meta && !isRetrying && (
              <div
                className="flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold"
                style={{
                  color: meta.color,
                  backgroundColor: meta.bgColor,
                  borderColor: meta.borderColor,
                }}
              >
                <span>{meta.symbol}</span>
                <span>
                  {move.moveNumber}
                  {move.color === 'w' ? '.' : '...'}
                  {move.san} is {meta.label}
                </span>
              </div>
            )}
          </div>

          {openingName && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
              <BookOpen className="h-3 w-3" />
              <span>{openingName}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-slate-700/70 bg-[#0f1115] p-3.5 text-sm leading-relaxed text-slate-200">
        {isThinking ? (
          <div className="flex items-center gap-2 text-slate-400">
            <span className="inline-block h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            <span>Evaluating position with Stockfish...</span>
          </div>
        ) : isRetrying ? (
          <div>
            {retryStatus === 'wrong' ? (
              <p className="text-amber-300">
                Not quite—that isn’t the strongest move here. Try looking for a better tactical or positional response!
              </p>
            ) : retryStatus === 'correct' ? (
              <p className="text-emerald-400 font-medium">
                Excellent! You found {move?.bestMoveSan}, the best move in the position!
              </p>
            ) : (
              <p className="text-slate-200">
                Your turn! Instead of <span className="font-mono text-rose-400">{move?.san}</span>, play the best move directly on the board.
              </p>
            )}
          </div>
        ) : move ? (
          <div className="space-y-2.5">
            <p>{move.explanation}</p>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {move.motifs
                .filter((m) => MOTIF_LABELS[m])
                .map((motif) => (
                  <span
                    key={motif}
                    className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-300"
                  >
                    {MOTIF_LABELS[motif]}
                  </span>
                ))}
              <span className="ml-auto font-mono text-[11px] text-slate-400">
                Eval: {formatEval(move.evalBefore)} →{' '}
                <span className="font-semibold text-slate-200">{formatEval(move.evalAfter)}</span>
              </span>
            </div>

            {isBadMove && move.bestMoveSan && move.bestMoveSan !== move.san && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs">
                <span className="text-emerald-300">
                  Best move: <strong className="font-mono text-emerald-200">{move.bestMoveSan}</strong>
                </span>
                <span className="text-[11px] text-emerald-400/80">
                  -{move.winPctLoss.toFixed(1)}% Win
                </span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-slate-400">
            Make a move on the board to receive real-time Stockfish coaching and tactical insights.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {mode === 'play' && onRequestHint && (
          <button
            type="button"
            onClick={onRequestHint}
            disabled={isThinking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1115] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300 disabled:opacity-40"
          >
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
            {hintLevel === 0
              ? 'Hint (Piece)'
              : hintLevel === 1
              ? 'Show Best Move'
              : 'Hint Shown'}
          </button>
        )}

        {mode === 'play' && canTakeBack && onTakeBack && (
          <button
            type="button"
            onClick={onTakeBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Take Back &amp; Try Again
          </button>
        )}

        {mode === 'review' && move && (move.refutationPv.length > 0 || move.bestPv.length > 0) && onToggleFollowUp && (
          <button
            type="button"
            onClick={onToggleFollowUp}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isFollowUpPlaying
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-[#0f1115] text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            {isFollowUpPlaying ? 'Stop Follow-Up' : 'Show Follow-Up'}
          </button>
        )}

        {mode === 'review' && isBadMove && !isRetrying && onStartRetry && (
          <button
            type="button"
            onClick={onStartRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <Target className="h-3.5 w-3.5" />
            Retry Move
          </button>
        )}

        {mode === 'review' && isRetrying && onCancelRetry && (
          <button
            type="button"
            onClick={onCancelRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f1115] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-slate-500"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Exit Retry
          </button>
        )}
      </div>
    </div>
  );
};
