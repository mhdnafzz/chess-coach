import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Flag, GitCompare, Lightbulb, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { CLASSIFICATION_META } from '../engine/coachEngine';
import { explainTopMove } from '../engine/explainTopMove';
import type { AnalyzedMove, BotProfile } from '../types/chess';
import {
  downloadKokoroVoice,
  loadVoiceEnabled,
  saveVoiceEnabled,
  speakAsCoach,
  stopCoachSpeech,
  subscribeKokoroState,
  type KokoroProgressState,
} from '../utils/coachSpeech';
import { CoachAvatar } from './CoachAvatars';

interface CoachSidebarProps {
  bot: BotProfile;
  playerColor: 'w' | 'b';
  moves: AnalyzedMove[];
  selectedPly: number;
  onSelectPly: (ply: number) => void;
  openingName?: string;
  isThinking: boolean;
  hintActive: boolean;
  isLoadingHint: boolean;
  onToggleHint: () => void;
  compareActive?: boolean;
  onToggleCompare?: (targetSquares: string[], reasoning: string) => void;
  onPlayTopMoveInstead?: (move: AnalyzedMove) => void;
  onTakeBack: () => void;
  onResign: () => void;
  canTakeBack: boolean;
  gameOverText: string | null;
}

export const CoachSidebar: React.FC<CoachSidebarProps> = ({
  bot,
  playerColor,
  moves,
  selectedPly,
  onSelectPly,
  openingName,
  isThinking,
  hintActive,
  isLoadingHint,
  onToggleHint,
  compareActive = false,
  onToggleCompare,
  onPlayTopMoveInstead,
  onTakeBack,
  onResign,
  canTakeBack,
  gameOverText,
}) => {
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => loadVoiceEnabled());
  const [kokoroState, setKokoroState] = useState<KokoroProgressState>({
    status: 'idle',
    progress: 0,
    loadedMb: 0,
    totalMb: 88.6,
  });
  const lastSpokenKeyRef = useRef<string>('');
  const moveListContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeKokoroState((s) => {
      setKokoroState(s);
    });
  }, []);

  const visibleMoves = useMemo(() => moves.slice(0, selectedPly), [moves, selectedPly]);
  const activeMove = visibleMoves[visibleMoves.length - 1] ?? null;

  // Strictly attribute Bottom Bubble to the human player's most recent move
  const lastPlayerMove = useMemo(() => {
    for (let i = visibleMoves.length - 1; i >= 0; i--) {
      if (visibleMoves[i].color === playerColor) {
        return visibleMoves[i];
      }
    }
    return null;
  }, [visibleMoves, playerColor]);

  // Strictly attribute Top Bubble to the Coach Bot's reply or opening lore
  const lastBotMove = useMemo(() => {
    for (let i = visibleMoves.length - 1; i >= 0; i--) {
      if (visibleMoves[i].color !== playerColor) {
        return visibleMoves[i];
      }
    }
    return null;
  }, [visibleMoves, playerColor]);

  const topBubbleText = useMemo(() => {
    if (!activeMove) {
      return `Hi! I’m ${bot.name}. Make your opening move whenever you’re ready—I’ll explain ideas and tactics as we play.`;
    }
    if (activeMove.color !== playerColor) {
      if (activeMove.openingName && activeMove.ply <= 14) {
        return `I played ${activeMove.san} — ${activeMove.opponentContextBubble}`;
      }
      return `I played ${activeMove.san}. ${activeMove.opponentContextBubble}`;
    }
    if (lastBotMove) {
      return lastBotMove.opponentContextBubble;
    }
    return activeMove.opponentContextBubble;
  }, [activeMove, bot.name, lastBotMove, playerColor]);

  const bottomBubbleText = useMemo(() => {
    if (isThinking && activeMove?.color === playerColor) {
      return activeMove.playerEvalBubble;
    }
    if (isThinking && !activeMove) {
      return 'Evaluating opening position...';
    }
    if (lastPlayerMove) {
      return lastPlayerMove.playerEvalBubble;
    }
    return 'Tip: Control the center with e4 or d4, develop your knights and bishops, and castle early!';
  }, [activeMove, isThinking, lastPlayerMove, playerColor]);

  const meta = lastPlayerMove ? CLASSIFICATION_META[lastPlayerMove.classification] : null;

  const topMoveComparison = useMemo(() => {
    if (!lastPlayerMove || !lastPlayerMove.bestMoveUci) return null;
    if (lastPlayerMove.bestMoveUci === lastPlayerMove.uci) return null;
    return explainTopMove({
      fenBefore: lastPlayerMove.fenBefore,
      playerMoveUci: lastPlayerMove.uci,
      playerMoveSan: lastPlayerMove.san,
      bestMoveUci: lastPlayerMove.bestMoveUci,
      evalBefore: lastPlayerMove.evalBefore,
      evalAfter: lastPlayerMove.evalAfter,
    });
  }, [lastPlayerMove]);

  useEffect(() => {
    if (selectedPly === moves.length && moveListContainerRef.current) {
      moveListContainerRef.current.scrollTop = moveListContainerRef.current.scrollHeight;
    }
  }, [moves.length, selectedPly]);

  // Auto-speak once per full turn (when bot finishes replying, or immediately on player blunder)
  useEffect(() => {
    if (!voiceEnabled || isThinking) return;
    if (!activeMove) return;

    const isBlunderOrMistake =
      activeMove.color === playerColor &&
      (activeMove.classification === 'mistake' || activeMove.classification === 'blunder');

    // Wait for bot's reply on normal player moves so we speak once per full turn
    if (activeMove.color === playerColor && !isBlunderOrMistake) {
      return;
    }

    const speechText = isBlunderOrMistake
      ? bottomBubbleText
      : lastPlayerMove
      ? lastPlayerMove.playerEvalBubble
      : topBubbleText;

    const cls = isBlunderOrMistake
      ? activeMove.classification
      : lastPlayerMove?.classification;

    const key = `${activeMove.ply}-${speechText}`;
    if (key === lastSpokenKeyRef.current) return;
    lastSpokenKeyRef.current = key;

    speakAsCoach(bot.id, speechText, voiceEnabled, false, cls);
  }, [voiceEnabled, isThinking, activeMove, playerColor, bottomBubbleText, topBubbleText, lastPlayerMove, bot.id]);

  useEffect(() => {
    return () => {
      stopCoachSpeech();
    };
  }, []);

  const toggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      saveVoiceEnabled(next);
      if (!next) {
        stopCoachSpeech();
      }
      return next;
    });
  };

  const movePairs: Array<{
    moveNumber: number;
    white?: AnalyzedMove;
    black?: AnalyzedMove;
  }> = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
    });
  }

  return (
    <aside className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#21242b] shadow-2xl lg:h-full lg:min-h-0">
      {/* 1. Header Bar */}
      <div className="relative flex shrink-0 items-center justify-between border-b border-slate-700/60 px-3 py-2.5">
        {kokoroState.status === 'ready' ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-[#81b64c]/15 px-2 py-0.5 text-[10px] font-bold text-[#a7dc72]">
            <Sparkles className="h-3 w-3" />
            HD Voice
          </span>
        ) : kokoroState.status === 'downloading' ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
            HD {kokoroState.progress}%
            {kokoroState.loadedMb > 0 ? ` (${kokoroState.loadedMb}MB)` : ''}
          </span>
        ) : kokoroState.status === 'error' ? (
          <button
            type="button"
            onClick={() => downloadKokoroVoice()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#eb6150]/50 bg-[#eb6150]/15 px-2 py-0.5 text-[10px] font-bold text-[#ff8b7d] hover:bg-[#eb6150]/25"
            title={kokoroState.errorMsg || 'Download stalled — click to retry'}
          >
            Retry Download
          </button>
        ) : (
          <button
            type="button"
            onClick={() => downloadKokoroVoice()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-[#16181d] px-2 py-0.5 text-[10px] font-bold text-slate-300 transition hover:border-[#81b64c] hover:text-white"
            title="Download Kokoro Neural HD Voice (~88.6 MB q8)"
          >
            <Sparkles className="h-3 w-3 text-[#81b64c]" />
            HD Voice
          </button>
        )}

        <h2 className="text-sm font-extrabold tracking-wide text-slate-100">
          Play Coach
        </h2>

        <button
          type="button"
          onClick={toggleVoice}
          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition ${
            voiceEnabled
              ? 'border-[#81b64c]/60 bg-[#81b64c]/20 text-[#9ad165]'
              : 'border-slate-700 bg-[#16181d] text-slate-400 hover:text-slate-200'
          }`}
          title={voiceEnabled ? 'Mute Coach Voice' : 'Enable Coach Voice'}
          aria-label="Toggle Voice Readout"
        >
          {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* 2. Coach Portrait + Dual Stacked White Speech Bubbles */}
      <div className="flex shrink-0 items-start gap-3 p-3.5">
        <div className="flex shrink-0 flex-col items-center">
          <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-[#16181d] shadow-md">
            <CoachAvatar coachId={bot.id} size={64} />
          </div>
          <span className="mt-1 text-[10px] font-bold text-slate-400">{bot.elo}</span>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {/* Top Bubble: Bot Reply / Opening Context */}
          <div className="relative rounded-xl bg-white px-3 py-2 text-xs leading-snug text-slate-800 shadow-md">
            <span
              className="absolute top-5 -left-1.5 h-3 w-3 rotate-45 bg-white"
              aria-hidden="true"
            />
            <p className="relative z-10 font-medium">{topBubbleText}</p>
          </div>

          {/* Bottom Bubble: Human Player's Move Evaluation */}
          <div className="relative rounded-xl bg-white px-3 py-2 text-xs leading-snug text-slate-900 shadow-md">
            <span
              className="absolute top-3 -left-1.5 h-3 w-3 rotate-45 bg-white"
              aria-hidden="true"
            />
            <div className="relative z-10 space-y-1">
              {lastPlayerMove && meta && (
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.symbol} {meta.label}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-700">
                    {lastPlayerMove.moveNumber}
                    {lastPlayerMove.color === 'w' ? '.' : '...'}
                    {lastPlayerMove.san}
                  </span>
                </div>
              )}
              <p className="font-medium text-slate-800">{bottomBubbleText}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2.5 Engine Top Option Comparison Card */}
      {topMoveComparison && lastPlayerMove && !isThinking && (
        <div className="mx-3.5 mb-2.5 shrink-0 rounded-lg border border-white/10 bg-[#282b33] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-300">
                Engine Top Option:
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-[#81b64c]/20 px-2 py-0.5 font-mono text-xs font-extrabold text-[#a7dc72]">
                {topMoveComparison.pieceIcon} {topMoveComparison.bestMoveSan}
              </span>
              <span className="font-mono text-[11px] font-bold text-emerald-400">
                {topMoveComparison.edgeText}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                speakAsCoach(bot.id, topMoveComparison.reasoning, voiceEnabled);
              }}
              className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-400 hover:bg-white/10 hover:text-white"
              title="Read reasoning aloud"
            >
              Why Top Move?
            </button>
          </div>

          <p className="mt-1.5 text-[11.5px] leading-snug text-slate-200">
            {topMoveComparison.reasoning}
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (!compareActive) {
                  speakAsCoach(bot.id, topMoveComparison.reasoning, voiceEnabled);
                }
                onToggleCompare?.(
                  topMoveComparison.targetSquares,
                  topMoveComparison.reasoning
                );
              }}
              className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-md border py-1.5 text-[11px] font-bold transition ${
                compareActive
                  ? 'border-[#81b64c] bg-[#81b64c]/20 text-[#a7dc72]'
                  : 'border-white/10 bg-[#1e2025] text-slate-200 hover:border-white/25'
              }`}
            >
              <GitCompare className="h-3 w-3" />
              Compare on Board
            </button>

            <button
              type="button"
              disabled={Boolean(gameOverText)}
              onClick={() => onPlayTopMoveInstead?.(lastPlayerMove)}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#81b64c] py-1.5 text-[11px] font-extrabold text-slate-950 transition hover:bg-[#8ec458] disabled:opacity-40"
            >
              <Play className="h-3 w-3" />
              Play Top Move Instead
            </button>
          </div>
        </div>
      )}

      {/* 3. Opening Name Banner */}
      <div className="flex shrink-0 items-center gap-2 border-y border-slate-700/60 bg-[#181a20] px-4 py-1.5 text-xs">
        <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#81b64c]" />
        <span className="truncate font-semibold text-slate-200">
          {openingName || 'Starting Position'}
        </span>
      </div>

      {/* 4. Two-Column Algebraic Move List */}
      <div
        ref={moveListContainerRef}
        className="max-h-56 min-h-[140px] flex-1 overflow-y-auto px-3 py-2 lg:max-h-none lg:min-h-0"
      >
        {movePairs.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            Play a move on the board to begin.
          </div>
        ) : (
          <div className="space-y-1 text-xs">
            {movePairs.map((pair) => (
              <div
                key={pair.moveNumber}
                className="grid grid-cols-[32px_1fr_1fr] items-center gap-1 rounded-md px-1.5 py-0.5 odd:bg-[#1a1d23]/60"
              >
                <span className="font-mono text-[11px] text-slate-500">
                  {pair.moveNumber}.
                </span>

                {pair.white && (
                  <button
                    type="button"
                    onClick={() => onSelectPly(pair.white!.ply)}
                    className={`flex items-center justify-between rounded-md px-2 py-1 font-mono font-semibold transition ${
                      selectedPly === pair.white.ply
                        ? 'bg-[#81b64c]/25 text-[#a7dc72] ring-1 ring-[#81b64c]/60'
                        : 'text-slate-200 hover:bg-slate-700/40'
                    }`}
                  >
                    <span>{pair.white.san}</span>
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: CLASSIFICATION_META[pair.white.classification].color }}
                    >
                      {CLASSIFICATION_META[pair.white.classification].symbol}
                    </span>
                  </button>
                )}

                {pair.black ? (
                  <button
                    type="button"
                    onClick={() => onSelectPly(pair.black!.ply)}
                    className={`flex items-center justify-between rounded-md px-2 py-1 font-mono font-semibold transition ${
                      selectedPly === pair.black.ply
                        ? 'bg-[#81b64c]/25 text-[#a7dc72] ring-1 ring-[#81b64c]/60'
                        : 'text-slate-300 hover:bg-slate-700/40'
                    }`}
                  >
                    <span>{pair.black.san}</span>
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: CLASSIFICATION_META[pair.black.classification].color }}
                    >
                      {CLASSIFICATION_META[pair.black.classification].symbol}
                    </span>
                  </button>
                ) : (
                  <div />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Bottom 3-Button Action Dock */}
      <div className="shrink-0 border-t border-slate-700/60 bg-[#1b1e24] p-2.5">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onResign}
            disabled={Boolean(gameOverText)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#2a2e37] py-2.5 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
          >
            <Flag className="h-3.5 w-3.5 text-slate-300" />
            <span>Resign</span>
          </button>

          <button
            type="button"
            onClick={onToggleHint}
            disabled={isThinking || isLoadingHint || Boolean(gameOverText)}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-extrabold text-slate-950 shadow-md transition disabled:opacity-50 ${
              hintActive
                ? 'bg-[#9ad165] ring-2 ring-white/50'
                : 'bg-[#81b64c] hover:bg-[#8ec458]'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{isLoadingHint ? 'Loading...' : hintActive ? 'Hide Hint' : 'Idea Hint'}</span>
          </button>

          <button
            type="button"
            onClick={onTakeBack}
            disabled={!canTakeBack || Boolean(gameOverText)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#2a2e37] py-2.5 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-300" />
            <span>Take Back</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
