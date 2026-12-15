import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ChevronRight, Play, RotateCcw, Swords } from 'lucide-react';
import type { Arrow } from 'react-chessboard';
import { COACH_AND_BOTS } from '../data/bots';
import { matchOpening } from '../data/openings';
import { analyzeAndClassifyMove, getVisualHintData } from '../engine/coachEngine';
import { stockfish } from '../engine/stockfishWorker';
import type { AnalyzedMove, BotProfile, EvalScore, VisualHintData } from '../types/chess';
import { BoardView } from './BoardView';
import { CoachSidebar } from './CoachSidebar';
import { EvalBar } from './EvalBar';

interface PlayModeProps {
  onSendToReview: (pgn: string, whiteName: string, blackName: string) => void;
}

export const PlayMode: React.FC<PlayModeProps> = ({ onSendToReview }) => {
  const [selectedBot, setSelectedBot] = useState<BotProfile>(COACH_AND_BOTS[0]);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [gameActive, setGameActive] = useState(false);

  const chessRef = useRef<Chess>(new Chess());
  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [selectedPly, setSelectedPly] = useState<number>(0);
  const [currentEval, setCurrentEval] = useState<EvalScore>({ type: 'cp', value: 20 });
  const [isThinking, setIsThinking] = useState(false);
  const [gameOverText, setGameOverText] = useState<string | null>(null);
  const [pausedForTakeBack, setPausedForTakeBack] = useState(false);

  // Visual Idea Hint overlay state
  const [hintActive, setHintActive] = useState(false);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [visualHint, setVisualHint] = useState<VisualHintData | null>(null);

  const preMoveEvalRef = useRef<{
    evalScore: EvalScore;
    bestMove: string;
    bestPv: string[];
    secondBest?: EvalScore;
  } | null>(null);

  const botColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';

  const checkGameOver = useCallback((c: Chess): string | null => {
    if (c.isCheckmate()) {
      const winner = c.turn() === 'w' ? 'Black' : 'White';
      return `Checkmate — ${winner} wins!`;
    }
    if (c.isStalemate()) return 'Draw by stalemate';
    if (c.isThreefoldRepetition()) return 'Draw by threefold repetition';
    if (c.isInsufficientMaterial()) return 'Draw by insufficient material';
    if (c.isDraw()) return 'Game drawn';
    return null;
  }, []);

  const clearHint = useCallback(() => {
    setHintActive(false);
    setVisualHint(null);
  }, []);

  const preparePlayerTurnEval = useCallback(async (currentFen: string) => {
    try {
      const res = await stockfish.evaluatePosition(currentFen, 10, 2);
      preMoveEvalRef.current = {
        evalScore: res.primaryScore,
        bestMove: res.bestMove,
        bestPv: res.primaryPv,
        secondBest: res.secondBestScore,
      };
      setCurrentEval(res.primaryScore);
    } catch {
      // ignore if game restarted
    }
  }, []);

  const triggerBotReply = useCallback(
    async (boardFen: string, bot: BotProfile, prevAnalyzed?: AnalyzedMove) => {
      const c = new Chess(boardFen);
      if (c.isGameOver()) return;

      setIsThinking(true);
      try {
        const { moveUci } = await stockfish.getBotMove(boardFen, {
          elo: bot.elo,
          depth: bot.depth,
          noiseChance: bot.noiseChance,
        });

        if (!moveUci || moveUci.length < 4) {
          setIsThinking(false);
          return;
        }

        const from = moveUci.slice(0, 2) as Square;
        const to = moveUci.slice(2, 4) as Square;
        const promotion = moveUci[4];

        const fenBefore = chessRef.current.fen();
        const moveObj = chessRef.current.move({ from, to, promotion });
        if (!moveObj) {
          setIsThinking(false);
          return;
        }

        const fenAfter = chessRef.current.fen();
        setFen(fenAfter);

        const postRes = await stockfish.evaluatePosition(fenAfter, 10, 2);
        setCurrentEval(postRes.primaryScore);

        const sanHistory = chessRef.current.history();
        const ply = sanHistory.length;

        const analyzed = analyzeAndClassifyMove({
          ply,
          moveNumber: Math.ceil(ply / 2),
          color: moveObj.color,
          san: moveObj.san,
          uci: moveUci,
          from: moveObj.from,
          to: moveObj.to,
          fenBefore,
          fenAfter,
          evalBefore: preMoveEvalRef.current?.evalScore ?? postRes.primaryScore,
          evalAfter: postRes.primaryScore,
          bestMoveUci: moveUci,
          bestPv: [moveUci],
          refutationPv: postRes.primaryPv,
          prevMoveClassification: prevAnalyzed?.classification,
          prevMoveSan: prevAnalyzed?.san,
          prevMoveColor: prevAnalyzed?.color,
          sanHistoryUpToMove: sanHistory,
        });

        setMoves((prev) => {
          const next = [...prev, analyzed];
          setSelectedPly(next.length);
          return next;
        });

        preMoveEvalRef.current = {
          evalScore: postRes.primaryScore,
          bestMove: postRes.bestMove,
          bestPv: postRes.primaryPv,
          secondBest: postRes.secondBestScore,
        };

        const over = checkGameOver(chessRef.current);
        if (over) {
          setGameOverText(over);
        }
      } finally {
        setIsThinking(false);
      }
    },
    [checkGameOver]
  );

  const startNewGame = useCallback(
    async (colorChoice?: 'w' | 'b' | 'random', botOverride?: BotProfile) => {
      const bot = botOverride ?? selectedBot;
      const chosenColor: 'w' | 'b' =
        colorChoice === 'random'
          ? Math.random() < 0.5
            ? 'w'
            : 'b'
          : colorChoice ?? playerColor;

      setPlayerColor(chosenColor);
      chessRef.current = new Chess();
      const startFen = chessRef.current.fen();
      setFen(startFen);
      setMoves([]);
      setSelectedPly(0);
      setGameOverText(null);
      clearHint();
      setPausedForTakeBack(false);
      setCurrentEval({ type: 'cp', value: 20 });
      setGameActive(true);

      if (chosenColor === 'b') {
        await triggerBotReply(startFen, bot);
      } else {
        await preparePlayerTurnEval(startFen);
      }
    },
    [playerColor, selectedBot, triggerBotReply, preparePlayerTurnEval, clearHint]
  );

  useEffect(() => {
    startNewGame('w', COACH_AND_BOTS[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePlayerMove = (from: string, to: string, promotion?: string): boolean => {
    if (isThinking || gameOverText || pausedForTakeBack) return false;
    if (selectedPly !== moves.length) {
      setSelectedPly(moves.length);
    }
    if (chessRef.current.turn() !== playerColor) return false;

    const fenBefore = chessRef.current.fen();
    let moveObj;
    try {
      moveObj = chessRef.current.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moveObj) return false;

    clearHint();
    const fenAfter = chessRef.current.fen();
    const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion ?? ''}`;
    setFen(fenAfter);

    const sanHistory = chessRef.current.history();
    const ply = sanHistory.length;
    const prevMove = moves[moves.length - 1];

    (async () => {
      setIsThinking(true);
      try {
        const evalBeforeData = preMoveEvalRef.current ?? {
          evalScore: currentEval,
          bestMove: uci,
          bestPv: [uci],
        };

        const postRes = await stockfish.evaluatePosition(fenAfter, 10, 1);
        setCurrentEval(postRes.primaryScore);

        const analyzed = analyzeAndClassifyMove({
          ply,
          moveNumber: Math.ceil(ply / 2),
          color: moveObj.color,
          san: moveObj.san,
          uci,
          from: moveObj.from,
          to: moveObj.to,
          fenBefore,
          fenAfter,
          evalBefore: evalBeforeData.evalScore,
          evalAfter: postRes.primaryScore,
          bestMoveUci: evalBeforeData.bestMove,
          bestPv: evalBeforeData.bestPv,
          refutationPv: postRes.primaryPv,
          secondBestEval: evalBeforeData.secondBest,
          prevMoveClassification: prevMove?.classification,
          prevMoveSan: prevMove?.san,
          prevMoveColor: prevMove?.color,
          sanHistoryUpToMove: sanHistory,
        });

        setMoves((prev) => {
          const next = [...prev, analyzed];
          setSelectedPly(next.length);
          return next;
        });

        preMoveEvalRef.current = {
          evalScore: postRes.primaryScore,
          bestMove: postRes.bestMove,
          bestPv: postRes.primaryPv,
        };

        const over = checkGameOver(chessRef.current);
        if (over) {
          setGameOverText(over);
          setIsThinking(false);
          return;
        }

        if (
          selectedBot.isCoach &&
          (analyzed.classification === 'mistake' || analyzed.classification === 'blunder')
        ) {
          setPausedForTakeBack(true);
          setIsThinking(false);
          return;
        }

        await triggerBotReply(fenAfter, selectedBot, analyzed);
      } catch {
        setIsThinking(false);
      }
    })();

    return true;
  };

  const handleTakeBack = async () => {
    if (isThinking || gameOverText) return;
    clearHint();

    if (pausedForTakeBack) {
      chessRef.current.undo();
      const restoredFen = chessRef.current.fen();
      setFen(restoredFen);
      setMoves((prev) => {
        const next = prev.slice(0, -1);
        setSelectedPly(next.length);
        return next;
      });
      setPausedForTakeBack(false);
      await preparePlayerTurnEval(restoredFen);
      return;
    }

    // Undo full turn (bot reply + player move)
    if (moves.length >= 2) {
      chessRef.current.undo();
      chessRef.current.undo();
      const restoredFen = chessRef.current.fen();
      setFen(restoredFen);
      setMoves((prev) => {
        const next = prev.slice(0, -2);
        setSelectedPly(next.length);
        return next;
      });
      await preparePlayerTurnEval(restoredFen);
    } else if (moves.length === 1 && playerColor === 'w') {
      chessRef.current.undo();
      const restoredFen = chessRef.current.fen();
      setFen(restoredFen);
      setMoves([]);
      setSelectedPly(0);
      await preparePlayerTurnEval(restoredFen);
    }
  };

  const handleContinueAfterWarning = async () => {
    setPausedForTakeBack(false);
    const lastAnalyzed = moves[moves.length - 1];
    await triggerBotReply(chessRef.current.fen(), selectedBot, lastAnalyzed);
  };

  const handleToggleHint = async () => {
    if (hintActive) {
      clearHint();
      return;
    }
    const targetFen =
      selectedPly === moves.length
        ? fen
        : selectedPly > 0
        ? moves[selectedPly - 1].fenAfter
        : new Chess().fen();

    setIsLoadingHint(true);
    try {
      const hintData = await getVisualHintData(targetFen);
      setVisualHint(hintData);
      setHintActive(true);
    } finally {
      setIsLoadingHint(false);
    }
  };

  const handleResign = () => {
    if (!gameActive || gameOverText) return;
    const winner = playerColor === 'w' ? 'Black' : 'White';
    setGameOverText(`You resigned — ${winner} wins`);
  };

  const displayedMove = selectedPly > 0 ? moves[selectedPly - 1] ?? null : null;
  const displayedFen =
    selectedPly === moves.length
      ? fen
      : displayedMove
      ? displayedMove.fenAfter
      : new Chess().fen();

  const displayedEval: EvalScore = displayedMove
    ? displayedMove.evalAfter
    : currentEval;

  const displayedLastMove = displayedMove
    ? { from: displayedMove.from, to: displayedMove.to }
    : null;

  const openingName = useMemo(() => {
    const sans = moves.slice(0, selectedPly).map((m) => m.san);
    return matchOpening(sans)?.name;
  }, [moves, selectedPly]);

  const arrows: Arrow[] = useMemo(() => {
    if (!hintActive || !visualHint) return [];
    return [...visualHint.threatArrows, ...visualHint.planArrows];
  }, [hintActive, visualHint]);

  const badge = useMemo(() => {
    if (!displayedMove) return null;
    return {
      square: displayedMove.to,
      classification: displayedMove.classification,
    };
  }, [displayedMove]);

  const whiteName = playerColor === 'w' ? 'You' : selectedBot.name;
  const blackName = playerColor === 'b' ? 'You' : selectedBot.name;

  return (
    <div className="space-y-4">
      {/* Compact Persona & Color Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#21242b] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 flex items-center gap-1.5 text-xs font-bold text-slate-400">
            <Swords className="h-3.5 w-3.5 text-[#81b64c]" />
            Coach:
          </span>
          {COACH_AND_BOTS.map((bot) => {
            const active = bot.id === selectedBot.id;
            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  setSelectedBot(bot);
                  startNewGame(playerColor, bot);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-[#81b64c] bg-[#81b64c]/20 text-[#a7dc72]'
                    : 'border-slate-700/70 bg-[#16181d] text-slate-300 hover:border-slate-600'
                }`}
              >
                {bot.name} ({bot.elo})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-700/70 bg-[#16181d] p-0.5 text-[11px]">
            {(['w', 'b', 'random'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => startNewGame(c)}
                className={`rounded-md px-2 py-1 font-semibold transition ${
                  c === playerColor
                    ? 'bg-[#81b64c] text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => startNewGame(playerColor)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#16181d] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#81b64c]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New
          </button>
        </div>
      </div>

      {/* Main Play Coach Split Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,580px)_1fr]">
        {/* Left Column: Top Player Bar + [EvalBar | Board] + Bottom Player Bar */}
        <div className="space-y-2">
          {/* Top Coach Bar */}
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#21242b] px-3 py-2">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg border bg-[#16181d] text-xs font-extrabold"
                style={{ borderColor: selectedBot.accentColor, color: selectedBot.accentColor }}
              >
                {selectedBot.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-100">{selectedBot.name}</span>
                <span className="rounded bg-[#16181d] px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-300">
                  ({selectedBot.elo})
                </span>
              </div>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {isThinking ? (
                <span className="animate-pulse text-amber-400">Thinking...</span>
              ) : chessRef.current.turn() === botColor ? (
                'Bot turn'
              ) : (
                'Your turn'
              )}
            </span>
          </div>

          {/* Slim EvalBar flush to Left Edge of Board */}
          <div className="flex items-stretch">
            <EvalBar
              score={displayedEval}
              orientation={playerColor === 'w' ? 'white' : 'black'}
            />
            <div className="flex-1">
              <BoardView
                fen={displayedFen}
                orientation={playerColor === 'w' ? 'white' : 'black'}
                interactive={
                  !isThinking &&
                  !gameOverText &&
                  !pausedForTakeBack &&
                  selectedPly === moves.length
                }
                playerColor={playerColor}
                onMove={handlePlayerMove}
                lastMove={displayedLastMove}
                arrows={arrows}
                badge={badge}
                hintTargetSquares={hintActive && visualHint ? visualHint.targetSquares : []}
              />
            </div>
          </div>

          {/* Bottom User Bar */}
          <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#21242b] px-3 py-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`h-4 w-4 rounded-xs border ${
                  playerColor === 'w'
                    ? 'border-slate-400 bg-slate-100'
                    : 'border-slate-600 bg-slate-800'
                }`}
              />
              <span className="text-sm font-bold text-slate-100">
                You ({playerColor === 'w' ? 'White' : 'Black'})
              </span>
            </div>
            {selectedPly < moves.length && (
              <button
                type="button"
                onClick={() => setSelectedPly(moves.length)}
                className="rounded-md bg-[#81b64c]/20 px-2.5 py-1 text-xs font-bold text-[#a7dc72] hover:bg-[#81b64c]/30"
              >
                Return to Live Move
              </button>
            )}
          </div>

          {/* Pause / Game Over Banners */}
          {pausedForTakeBack && (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5">
              <span className="text-xs font-semibold text-amber-200">
                Coach paused—click Take Back to retry, or continue anyway.
              </span>
              <button
                type="button"
                onClick={handleContinueAfterWarning}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#16181d] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:text-white"
              >
                Continue
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {gameOverText && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#81b64c]/50 bg-[#81b64c]/15 px-4 py-3">
              <div>
                <p className="text-sm font-bold text-[#a7dc72]">{gameOverText}</p>
                <p className="text-xs text-slate-300">
                  Review this match for full accuracy &amp; phase grades.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSendToReview(chessRef.current.pgn(), whiteName, blackName)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#81b64c] px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-[#8ec458]"
              >
                <Play className="h-3.5 w-3.5" />
                Review Game
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Play Coach Sidebar */}
        <CoachSidebar
          bot={selectedBot}
          playerColor={playerColor}
          moves={moves}
          selectedPly={selectedPly}
          onSelectPly={(ply) => {
            clearHint();
            setSelectedPly(ply);
          }}
          openingName={openingName}
          isThinking={isThinking}
          hintActive={hintActive}
          isLoadingHint={isLoadingHint}
          onToggleHint={handleToggleHint}
          onTakeBack={handleTakeBack}
          onResign={handleResign}
          canTakeBack={pausedForTakeBack || moves.length >= (playerColor === 'w' ? 1 : 2)}
          gameOverText={gameOverText}
        />
      </div>
    </div>
  );
};
