import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { ChevronRight, Play, RotateCcw, Users, Volume2, X } from 'lucide-react';
import type { Arrow } from 'react-chessboard';
import { COACH_PERSONAS, type CoachPersona } from '../data/coaches';
import { matchOpening } from '../data/openings';
import {
  analyzeAndClassifyMove,
  computeGameReviewStats,
  getVisualHintData,
} from '../engine/coachEngine';
import { stockfish } from '../engine/stockfishWorker';
import type { AnalyzedMove, EvalScore, SavedGameRecord, VisualHintData } from '../types/chess';
import { loadVoiceEnabled, previewCoachVoice } from '../utils/coachSpeech';
import { soundFx } from '../utils/sound';
import { BoardView } from './BoardView';
import { CoachAvatar } from './CoachAvatars';
import { CoachSidebar } from './CoachSidebar';
import { EvalBar } from './EvalBar';

interface PlayCoachViewProps {
  playerElo: number;
  username?: string;
  initialFen?: string | null;
  onSendToReview: (pgn: string, whiteName: string, blackName: string) => void;
  onGameCompleted?: (record: SavedGameRecord, outcome: 'win' | 'loss' | 'draw') => void;
}

const PIECE_UNICODE: Record<'w' | 'b', Record<Exclude<PieceSymbol, 'k'>, string>> = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VALS: Record<Exclude<PieceSymbol, 'k'>, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

function computeCapturedAndAdvantage(fen: string) {
  const startCounts: Record<Exclude<PieceSymbol, 'k'>, number> = {
    q: 1,
    r: 2,
    b: 2,
    n: 2,
    p: 8,
  };
  const onBoard: Record<'w' | 'b', Record<Exclude<PieceSymbol, 'k'>, number>> = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };

  try {
    const c = new Chess(fen);
    for (const row of c.board()) {
      for (const cell of row) {
        if (cell && cell.type !== 'k') {
          onBoard[cell.color][cell.type]++;
        }
      }
    }
  } catch {
    // ignore
  }

  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  let whiteMat = 0;
  let blackMat = 0;

  (['q', 'r', 'b', 'n', 'p'] as const).forEach((t) => {
    whiteMat += onBoard.w[t] * PIECE_VALS[t];
    blackMat += onBoard.b[t] * PIECE_VALS[t];
    const lostBlack = Math.max(0, startCounts[t] - onBoard.b[t]);
    const lostWhite = Math.max(0, startCounts[t] - onBoard.w[t]);
    for (let i = 0; i < lostBlack; i++) capturedByWhite.push(PIECE_UNICODE.b[t]);
    for (let i = 0; i < lostWhite; i++) capturedByBlack.push(PIECE_UNICODE.w[t]);
  });

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdv: Math.max(0, whiteMat - blackMat),
    blackAdv: Math.max(0, blackMat - whiteMat),
  };
}

const PlayerPawnAvatar: React.FC<{ color: 'w' | 'b' }> = ({ color }) => (
  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#262930]">
    <svg width="20" height="24" viewBox="0 0 24 28" aria-hidden="true">
      <circle cx="12" cy="7" r="4.2" fill={color === 'w' ? '#f3f4f6' : '#4b5563'} />
      <rect x="8" y="11.5" width="8" height="2" rx="1" fill="#d4af37" />
      <path
        d="M8.5 13.5h7l-1.2 5.5 2.4 5H7.3l2.4-5-1.2-5.5z"
        fill={color === 'w' ? '#f3f4f6' : '#4b5563'}
      />
      <rect x="5" y="24" width="14" height="2.8" rx="1.2" fill="#d4af37" />
    </svg>
  </div>
);

export const PlayCoachView: React.FC<PlayCoachViewProps> = ({
  playerElo,
  username = 'muhnafZ',
  initialFen = null,
  onSendToReview,
  onGameCompleted,
}) => {
  const [selectedCoach, setSelectedCoach] = useState<CoachPersona>(COACH_PERSONAS[0]);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [showCoachModal, setShowCoachModal] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const chessRef = useRef<Chess>(new Chess());
  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [selectedPly, setSelectedPly] = useState<number>(0);
  const [currentEval, setCurrentEval] = useState<EvalScore>({ type: 'cp', value: 20 });
  const [isThinking, setIsThinking] = useState(false);
  const [gameOverText, setGameOverText] = useState<string | null>(null);
  const [pausedForTakeBack, setPausedForTakeBack] = useState(false);

  const [hintActive, setHintActive] = useState(false);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [visualHint, setVisualHint] = useState<VisualHintData | null>(null);
  const [compareActive, setCompareActive] = useState(false);
  const [compareTargets, setCompareTargets] = useState<string[]>([]);
  const [beginner300Mode, setBeginner300Mode] = useState(false);

  const botGenerationRef = useRef(0);
  const preMoveEvalRef = useRef<{
    evalScore: EvalScore;
    bestMove: string;
    bestPv: string[];
    secondBest?: EvalScore;
  } | null>(null);

  const activeCoach: CoachPersona = useMemo(() => {
    if (beginner300Mode && selectedCoach.id === 'coach-david') {
      return {
        ...selectedCoach,
        elo: 300,
        title: 'Beginner (300)',
        depth: 3,
        noiseChance: 0.65,
      };
    }
    if (!selectedCoach.isAdaptive) return selectedCoach;
    const targetElo = Math.max(400, Math.min(2400, playerElo - 50));
    return {
      ...selectedCoach,
      elo: targetElo,
      depth: targetElo < 800 ? 4 : targetElo < 1400 ? 8 : targetElo < 1900 ? 11 : 14,
      noiseChance: targetElo < 800 ? 0.45 : targetElo < 1300 ? 0.22 : 0.08,
    };
    }, [selectedCoach, playerElo, beginner300Mode]);

  const botColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';

  useEffect(() => {
    soundFx.enabled = soundEnabled;
  }, [soundEnabled]);

  const playMoveSound = (san: string, captured?: string) => {
    if (san.includes('#') || san.includes('+')) {
      soundFx.playCheck();
    } else if (san === 'O-O' || san === 'O-O-O') {
      soundFx.playCastle();
    } else if (captured) {
      soundFx.playCapture();
    } else {
      soundFx.playMove();
    }
  };

  const checkGameOver = useCallback((c: Chess): string | null => {
    if (c.isCheckmate()) {
      soundFx.playGameOver();
      const winner = c.turn() === 'w' ? 'Black' : 'White';
      return `Checkmate — ${winner} wins!`;
    }
    if (c.isStalemate()) {
      soundFx.playGameOver();
      return 'Draw by stalemate';
    }
    if (c.isThreefoldRepetition()) {
      soundFx.playGameOver();
      return 'Draw by threefold repetition';
    }
    if (c.isInsufficientMaterial()) {
      soundFx.playGameOver();
      return 'Draw by insufficient material';
    }
    if (c.isDraw()) {
      soundFx.playGameOver();
      return 'Game drawn';
    }
    return null;
  }, []);

  const clearHint = useCallback(() => {
    setHintActive(false);
    setVisualHint(null);
    setCompareActive(false);
    setCompareTargets([]);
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
      // ignore
    }
  }, []);

  const triggerBotReply = useCallback(
    async (boardFen: string, coach: CoachPersona, prevAnalyzed?: AnalyzedMove) => {
      const c = new Chess(boardFen);
      if (c.isGameOver()) return;

      const gen = botGenerationRef.current;
      setIsThinking(true);
      try {
        // Natural 450ms delay so user sees their own move badge first
        await new Promise((r) => window.setTimeout(r, 450));
        if (botGenerationRef.current !== gen) return;

        const { moveUci } = await stockfish.getBotMove(boardFen, {
          elo: coach.elo,
          depth: coach.depth,
          noiseChance: coach.noiseChance,
        });

        if (botGenerationRef.current !== gen) return;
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

        playMoveSound(moveObj.san, moveObj.captured);
        const fenAfter = chessRef.current.fen();
        setFen(fenAfter);

        const postRes = await stockfish.evaluatePosition(fenAfter, 10, 2);
        if (botGenerationRef.current !== gen) return;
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
          coachElo: coach.elo,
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
        if (botGenerationRef.current === gen) {
          setIsThinking(false);
        }
      }
    },
    [checkGameOver]
  );

  const startNewGame = useCallback(
    async (colorChoice?: 'w' | 'b' | 'random', coachOverride?: CoachPersona) => {
      botGenerationRef.current++;
      stockfish.stopCurrent();
      setIsThinking(false);

      const coach = coachOverride ?? activeCoach;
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

      if (chosenColor === 'b') {
        await triggerBotReply(startFen, coach);
      } else {
        await preparePlayerTurnEval(startFen);
      }
    },
    [playerColor, activeCoach, triggerBotReply, preparePlayerTurnEval, clearHint]
  );

  useEffect(() => {
    if (initialFen) {
      try {
        const c = new Chess(initialFen);
        const turn = c.turn();
        botGenerationRef.current++;
        stockfish.stopCurrent();
        chessRef.current = c;
        setPlayerColor(turn);
        setFen(c.fen());
        setMoves([]);
        setSelectedPly(0);
        setGameOverText(null);
        clearHint();
        setPausedForTakeBack(false);
        preparePlayerTurnEval(c.fen());
        return;
      } catch {
        // fallback to standard start
      }
    }
    startNewGame('w', COACH_PERSONAS[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFen]);

  const handlePlayerMove = (from: string, to: string, promotion?: string): boolean => {
    if (isThinking || gameOverText || pausedForTakeBack) return false;
    if (selectedPly !== moves.length) setSelectedPly(moves.length);
    if (chessRef.current.turn() !== playerColor) return false;

    const fenBefore = chessRef.current.fen();
    let moveObj;
    try {
      moveObj = chessRef.current.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moveObj) return false;

    playMoveSound(moveObj.san, moveObj.captured);
    clearHint();
    const fenAfter = chessRef.current.fen();
    const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion ?? ''}`;
    setFen(fenAfter);

    const sanHistory = chessRef.current.history();
    const ply = sanHistory.length;
    const prevMove = moves[moves.length - 1];
    const gen = botGenerationRef.current;

    (async () => {
      setIsThinking(true);
      try {
        const evalBeforeData = preMoveEvalRef.current ?? {
          evalScore: currentEval,
          bestMove: uci,
          bestPv: [uci],
        };

        const postRes = await stockfish.evaluatePosition(fenAfter, 10, 1);
        if (botGenerationRef.current !== gen) return;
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
          coachElo: activeCoach.elo,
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

        if (analyzed.classification === 'mistake' || analyzed.classification === 'blunder') {
          setPausedForTakeBack(true);
          setIsThinking(false);
          return;
        }

        await triggerBotReply(fenAfter, activeCoach, analyzed);
      } catch {
        if (botGenerationRef.current === gen) {
          setIsThinking(false);
        }
      }
    })();

    return true;
  };

  const handleTakeBack = async () => {
    if (gameOverText) return;
    clearHint();

    // Cancel any pending bot calculation cleanly
    botGenerationRef.current++;
    stockfish.stopCurrent();
    setIsThinking(false);

    if (pausedForTakeBack || chessRef.current.turn() === botColor) {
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
    await triggerBotReply(chessRef.current.fen(), activeCoach, moves[moves.length - 1]);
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
    if (gameOverText) return;
    botGenerationRef.current++;
    stockfish.stopCurrent();
    setIsThinking(false);
    soundFx.playGameOver();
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

  const displayedEval: EvalScore = displayedMove ? displayedMove.evalAfter : currentEval;
  const displayedLastMove = displayedMove ? { from: displayedMove.from, to: displayedMove.to } : null;

  const material = useMemo(() => computeCapturedAndAdvantage(displayedFen), [displayedFen]);

  const openingName = useMemo(() => {
    const sans = moves.slice(0, selectedPly).map((m) => m.san);
    return matchOpening(sans)?.name;
  }, [moves, selectedPly]);

  const handleToggleCompare = (targetSquares: string[]) => {
    if (compareActive) {
      setCompareActive(false);
      setCompareTargets([]);
    } else {
      setHintActive(false);
      setVisualHint(null);
      setCompareActive(true);
      setCompareTargets(targetSquares);
    }
  };

  const handlePlayTopMoveInstead = async (targetMove: AnalyzedMove) => {
    if (isThinking || gameOverText || !targetMove.bestMoveUci) return;
    clearHint();
    botGenerationRef.current++;
    stockfish.stopCurrent();

    // Rewind back to targetMove.fenBefore
    const pliesToUndo = moves.length - (targetMove.ply - 1);
    for (let i = 0; i < pliesToUndo; i++) {
      chessRef.current.undo();
    }

    const from = targetMove.bestMoveUci.slice(0, 2) as Square;
    const to = targetMove.bestMoveUci.slice(2, 4) as Square;
    const promotion = targetMove.bestMoveUci[4];

    const moveObj = chessRef.current.move({ from, to, promotion });
    if (!moveObj) return;

    playMoveSound(moveObj.san, moveObj.captured);
    const fenAfter = chessRef.current.fen();
    setFen(fenAfter);

    const sanHistory = chessRef.current.history();
    const postRes = await stockfish.evaluatePosition(fenAfter, 10, 1);
    setCurrentEval(postRes.primaryScore);

    const prevMove = moves[targetMove.ply - 2];
    const analyzed = analyzeAndClassifyMove({
      ply: targetMove.ply,
      moveNumber: targetMove.moveNumber,
      color: moveObj.color,
      san: moveObj.san,
      uci: targetMove.bestMoveUci,
      from: moveObj.from,
      to: moveObj.to,
      fenBefore: targetMove.fenBefore,
      fenAfter,
      evalBefore: targetMove.evalBefore,
      evalAfter: postRes.primaryScore,
      bestMoveUci: targetMove.bestMoveUci,
      bestPv: targetMove.bestPv,
      refutationPv: postRes.primaryPv,
      prevMoveClassification: prevMove?.classification,
      prevMoveSan: prevMove?.san,
      prevMoveColor: prevMove?.color,
      sanHistoryUpToMove: sanHistory,
      coachElo: activeCoach.elo,
    });

    const trimmed = moves.slice(0, targetMove.ply - 1);
    const nextMoves = [...trimmed, analyzed];
    setMoves(nextMoves);
    setSelectedPly(nextMoves.length);

    await triggerBotReply(fenAfter, activeCoach, analyzed);
  };

  const lastPlayerMove = useMemo(() => {
    const visible = moves.slice(0, selectedPly);
    for (let i = visible.length - 1; i >= 0; i--) {
      if (visible[i].color === playerColor) return visible[i];
    }
    return null;
  }, [moves, selectedPly, playerColor]);

  const arrows: Arrow[] = useMemo(() => {
    if (compareActive && lastPlayerMove && lastPlayerMove.bestMoveUci.length >= 4) {
      return [
        {
          startSquare: lastPlayerMove.bestMoveUci.slice(0, 2),
          endSquare: lastPlayerMove.bestMoveUci.slice(2, 4),
          color: '#81b64c',
        },
        {
          startSquare: lastPlayerMove.from,
          endSquare: lastPlayerMove.to,
          color: '#eb6150',
        },
      ];
    }
    if (!hintActive || !visualHint) return [];
    return [...visualHint.threatArrows, ...visualHint.planArrows];
  }, [compareActive, lastPlayerMove, hintActive, visualHint]);

  const badge = useMemo(() => {
    if (!displayedMove) return null;
    return { square: displayedMove.to, classification: displayedMove.classification };
  }, [displayedMove]);

  const whiteName = playerColor === 'w' ? username : activeCoach.name;
  const blackName = playerColor === 'b' ? username : activeCoach.name;

  // Persist completed game once
  const recordedGameRef = useRef<string | null>(null);
  useEffect(() => {
    if (!gameOverText || !onGameCompleted) return;
    const pgn = chessRef.current.pgn();
    if (recordedGameRef.current === pgn) return;
    recordedGameRef.current = pgn;

    const stats = computeGameReviewStats(moves);
    let outcome: 'win' | 'loss' | 'draw' = 'draw';
    let result = '1/2-1/2';
    if (gameOverText.includes('White wins')) {
      result = '1-0';
      outcome = playerColor === 'w' ? 'win' : 'loss';
    } else if (gameOverText.includes('Black wins')) {
      result = '0-1';
      outcome = playerColor === 'b' ? 'win' : 'loss';
    }

    onGameCompleted(
      {
        id: `live-${Date.now()}`,
        date: Date.now(),
        whiteName,
        blackName,
        whiteRating: playerColor === 'w' ? playerElo : activeCoach.elo,
        blackRating: playerColor === 'b' ? playerElo : activeCoach.elo,
        timeControl: 'rapid',
        movesCount: Math.ceil(moves.length / 2),
        userOutcome: outcome,
        result,
        pgn,
        whiteAccuracy: stats.whiteAccuracy,
        blackAccuracy: stats.blackAccuracy,
        openingName: [...moves].reverse().find((m) => m.openingName)?.openingName,
      },
      outcome
    );
  }, [
    gameOverText,
    onGameCompleted,
    moves,
    playerColor,
    whiteName,
    blackName,
    playerElo,
    activeCoach.elo,
  ]);

  const botCaptured = botColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const botAdv = botColor === 'w' ? material.whiteAdv : material.blackAdv;
  const userCaptured = playerColor === 'w' ? material.capturedByWhite : material.capturedByBlack;
  const userAdv = playerColor === 'w' ? material.whiteAdv : material.blackAdv;

  return (
    <div className="grid grid-cols-1 gap-4 pb-6 lg:h-full lg:min-h-0 lg:grid-cols-[1fr_390px] lg:pb-0 xl:grid-cols-[1fr_420px]">
      {/* Left Column: Focused Board + Top/Bottom Player Bars */}
      <div className="flex flex-col items-center justify-center gap-2 lg:h-full lg:min-h-0">
        {/* Top Opponent Bar */}
        <div className="flex w-full max-w-[min(calc(100vw-24px),calc(100vh-195px)+36px,600px)] items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#21242b] px-2.5 py-1.5 sm:px-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CoachAvatar coachId={activeCoach.id} size={32} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-slate-100">
                  {activeCoach.name}
                </span>
                <span className="rounded bg-[#16181d] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                  ({activeCoach.elo})
                </span>
                <span className="text-sm">{activeCoach.flag}</span>
              </div>
              {botCaptured.length > 0 && (
                <div className="flex items-center gap-1 text-xs leading-none text-slate-300">
                  <span>{botCaptured.join('')}</span>
                  {botAdv > 0 && (
                    <span className="rounded bg-slate-700/70 px-1 text-[10px] font-bold text-slate-200">
                      +{botAdv}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                isThinking
                  ? 'animate-pulse bg-amber-500/20 text-amber-300'
                  : chessRef.current.turn() === botColor
                  ? 'bg-slate-700/60 text-slate-300'
                  : 'bg-[#81b64c]/20 text-[#a7dc72]'
              }`}
            >
              {isThinking
                ? 'Thinking...'
                : chessRef.current.turn() === botColor
                ? 'Coach turn'
                : 'Your turn'}
            </span>
            <button
              type="button"
              onClick={() => setShowCoachModal(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[#16181d] px-2.5 py-1 text-xs font-bold text-slate-200 transition hover:border-[#81b64c]"
            >
              <Users className="h-3.5 w-3.5 text-[#81b64c]" />
              Change Coach
            </button>
          </div>
        </div>

        {/* Center [EvalBar | BoardView] */}
        <div className="relative flex items-stretch gap-2">
          <EvalBar
            score={displayedEval}
            orientation={playerColor === 'w' ? 'white' : 'black'}
          />
          <div className="w-[min(calc(100vw-58px),calc(100vh-195px),560px)] aspect-square">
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
              hintTargetSquares={
                compareActive
                  ? compareTargets
                  : hintActive && visualHint
                  ? visualHint.targetSquares
                  : []
              }
            />
          </div>

          {/* Post-Game Summary Overlay */}
          {gameOverText && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/70 backdrop-blur-xs">
              <div className="w-full max-w-xs rounded-2xl border border-slate-700 bg-[#21242b] p-5 text-center shadow-2xl">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-[#81b64c]/20 text-2xl">
                  🏆
                </div>
                <h3 className="text-base font-extrabold text-white">{gameOverText}</h3>
                <p className="mt-1 text-xs text-slate-400">
                  vs {activeCoach.name} ({activeCoach.elo}) • {Math.ceil(moves.length / 2)} moves
                </p>
                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => onSendToReview(chessRef.current.pgn(), whiteName, blackName)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#81b64c] py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-[#8ec458]"
                  >
                    <Play className="h-4 w-4" />
                    Review Game
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewGame(playerColor)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#16181d] py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    New Game
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom User Bar */}
        <div className="flex w-full max-w-[min(calc(100vw-24px),calc(100vh-195px)+36px,600px)] items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#21242b] px-2.5 py-1.5 sm:px-3">
          <div className="flex items-center gap-2.5">
            <PlayerPawnAvatar color={playerColor} />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-100">{username}</span>
                <span className="rounded bg-[#16181d] px-1.5 py-0.5 text-[11px] font-semibold text-slate-400">
                  {playerColor === 'w' ? 'White' : 'Black'}
                </span>
              </div>
              {userCaptured.length > 0 && (
                <div className="flex items-center gap-1 text-xs leading-none text-slate-300">
                  <span>{userCaptured.join('')}</span>
                  {userAdv > 0 && (
                    <span className="rounded bg-slate-700/70 px-1 text-[10px] font-bold text-slate-200">
                      +{userAdv}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pausedForTakeBack && (
              <button
                type="button"
                onClick={handleContinueAfterWarning}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                Continue Anyway
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
            {selectedPly < moves.length && (
              <button
                type="button"
                onClick={() => setSelectedPly(moves.length)}
                className="cursor-pointer rounded-md bg-[#81b64c]/20 px-2.5 py-1 text-xs font-bold text-[#a7dc72]"
              >
                Live Position
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Play Coach Sidebar */}
      <CoachSidebar
        bot={activeCoach}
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
        compareActive={compareActive}
        onToggleCompare={(sq) => handleToggleCompare(sq)}
        onPlayTopMoveInstead={handlePlayTopMoveInstead}
        onTakeBack={handleTakeBack}
        onResign={handleResign}
        canTakeBack={
          isThinking ||
          pausedForTakeBack ||
          moves.length >= (playerColor === 'w' ? 1 : 2)
        }
        gameOverText={gameOverText}
      />

      {/* Change Coach & Match Setup Modal */}
      {showCoachModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#21242b] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-white">
                  Choose Your Coach &amp; Match Setup
                </h3>
                <p className="text-xs text-slate-400">
                  Select a Coach persona, choose your side, or start a fresh game.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCoachModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 3x2 Coach Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {COACH_PERSONAS.map((coach) => {
                const active = coach.id === selectedCoach.id;
                const displayElo = coach.isAdaptive ? Math.max(400, playerElo - 50) : coach.elo;
                return (
                  <div
                    key={coach.id}
                    onClick={() => {
                      previewCoachVoice(coach.id, loadVoiceEnabled());
                      setSelectedCoach(coach);
                      setShowCoachModal(false);
                      startNewGame(playerColor, { ...coach, elo: displayElo });
                    }}
                    className={`group relative flex cursor-pointer flex-col items-center justify-between overflow-hidden rounded-xl border-2 bg-[#262930] px-2 pt-2 pb-2.5 text-center transition hover:-translate-y-0.5 ${
                      active
                        ? 'border-[#81b64c] shadow-[0_0_0_1px_rgba(129,182,76,0.4)]'
                        : 'border-slate-700/70 hover:border-slate-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        previewCoachVoice(coach.id, true);
                      }}
                      className="absolute top-1.5 right-1.5 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#16181d]/80 text-slate-300 transition hover:bg-[#81b64c] hover:text-slate-950"
                      title={`Preview ${coach.name}'s voice`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <CoachAvatar coachId={coach.id} size={96} />
                    <div className="mt-1.5 w-full">
                      <div
                        className={`truncate text-xs font-extrabold ${
                          active ? 'text-[#81b64c]' : 'text-slate-100'
                        }`}
                      >
                        {coach.name}
                      </div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-mono text-[11px] font-semibold text-slate-400">
                        <span>{coach.flag}</span>
                        <span>{displayElo}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Side & Sound Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/60 pt-4 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-300">Play As:</span>
                {(['w', 'b', 'random'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setShowCoachModal(false);
                      startNewGame(c);
                    }}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold ${
                      c === playerColor
                        ? 'bg-[#81b64c] text-slate-950'
                        : 'bg-[#16181d] text-slate-300 hover:text-white'
                    }`}
                  >
                    {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
                  </button>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={beginner300Mode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setBeginner300Mode(checked);
                    if (checked) {
                      setSelectedCoach(COACH_PERSONAS[0]);
                      setShowCoachModal(false);
                      startNewGame(playerColor, {
                        ...COACH_PERSONAS[0],
                        elo: 300,
                        depth: 3,
                        noiseChance: 0.65,
                      });
                    }
                  }}
                  className="accent-[#81b64c]"
                />
                300 Elo Beginner Mode
              </label>

              <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="accent-[#81b64c]"
                />
                Move Sound Effects
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
