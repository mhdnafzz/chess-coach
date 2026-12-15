import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  BookmarkPlus,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  FileText,
  FlipVertical2,
  GitBranch,
  Loader2,
  Play,
  SkipForward,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import type { Arrow } from 'react-chessboard';
import { SAMPLE_PGNS } from '../data/samplePgns';
import {
  analyzeAndClassifyMove,
  CLASSIFICATION_META,
  computeGameReviewStats,
} from '../engine/coachEngine';
import { stockfish } from '../engine/stockfishWorker';
import type {
  AnalyzedMove,
  EvalScore,
  GameReviewStats,
  MistakeDrillItem,
  SavedGameRecord,
} from '../types/chess';
import { loadVoiceEnabled, speakAsCoach } from '../utils/coachSpeech';
import { soundFx } from '../utils/sound';
import { BoardView } from './BoardView';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { GameReviewReport } from './GameReviewReport';

interface VariationBranch {
  id: string;
  anchorPly: number;
  label: string;
  moves: AnalyzedMove[];
}

interface ReviewModeProps {
  initialPgn?: string | null;
  initialWhite?: string;
  initialBlack?: string;
  onSaveMistakes: (items: MistakeDrillItem[]) => void;
  onSaveGame: (record: SavedGameRecord) => void;
  savedGames: SavedGameRecord[];
  onNewGame?: () => void;
  onPlayFromFen?: (fen: string) => void;
}

export const ReviewMode: React.FC<ReviewModeProps> = ({
  initialPgn,
  initialWhite,
  initialBlack,
  onSaveMistakes,
  onSaveGame,
  savedGames,
  onNewGame,
  onPlayFromFen,
}) => {
  const [pgnInput, setPgnInput] = useState<string>(initialPgn || SAMPLE_PGNS[0].pgn);
  const [depth, setDepth] = useState<number>(11);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [panelView, setPanelView] = useState<'setup' | 'report' | 'walkthrough'>('setup');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analyzedMoves, setAnalyzedMoves] = useState<AnalyzedMove[]>([]);
  const [stats, setStats] = useState<GameReviewStats | null>(null);
  const [players, setPlayers] = useState({
    white: initialWhite || 'White',
    black: initialBlack || 'Black',
    result: '*',
  });
  const [currentPly, setCurrentPly] = useState<number>(0);

  // Multi-branch variation tree state
  const [branches, setBranches] = useState<VariationBranch[]>([]);
  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [branchStepIdx, setBranchStepIdx] = useState<number>(0);
  const [autoReply, setAutoReply] = useState<boolean>(true);
  const [isVariationThinking, setIsVariationThinking] = useState<boolean>(false);
  const [punishPromptActive, setPunishPromptActive] = useState<boolean>(false);
  const [savedDrillToast, setSavedDrillToast] = useState<string | null>(null);
  const [collapsedAnchors, setCollapsedAnchors] = useState<Record<number, boolean>>({});

  // Interactive Coach tools: Follow-Up & Retry
  const [isFollowUpPlaying, setIsFollowUpPlaying] = useState(false);
  const [followUpFen, setFollowUpFen] = useState<string | null>(null);
  const [followUpArrows, setFollowUpArrows] = useState<Arrow[]>([]);
  const followUpTimerRef = useRef<number | null>(null);

  const [isRetrying, setIsRetrying] = useState(false);
  const [retryStatus, setRetryStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [retrySolvedFen, setRetrySolvedFen] = useState<string | null>(null);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) ?? null,
    [branches, activeBranchId]
  );

  const cancelFollowUp = useCallback(() => {
    if (followUpTimerRef.current) {
      window.clearInterval(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
    setIsFollowUpPlaying(false);
    setFollowUpFen(null);
    setFollowUpArrows([]);
  }, []);

  const exitVariation = useCallback(() => {
    setActiveBranchId(null);
    setBranchStepIdx(0);
    setPunishPromptActive(false);
  }, []);

  const selectPly = useCallback(
    (ply: number) => {
      cancelFollowUp();
      exitVariation();
      setIsRetrying(false);
      setRetryStatus('idle');
      setRetrySolvedFen(null);
      setCurrentPly(Math.max(0, Math.min(ply, analyzedMoves.length)));
    },
    [analyzedMoves.length, cancelFollowUp, exitVariation]
  );

  const runAnalysis = useCallback(
    async (pgnText: string, overrideWhite?: string, overrideBlack?: string) => {
      cancelFollowUp();
      exitVariation();
      setBranches([]);
      setIsRetrying(false);
      setErrorMsg(null);

      const parser = new Chess();
      try {
        parser.loadPgn(pgnText);
      } catch {
        setErrorMsg('Invalid PGN format. Please check the moves and headers.');
        return;
      }

      const verboseMoves = parser.history({ verbose: true });
      if (verboseMoves.length === 0) {
        setErrorMsg('No legal moves found in the provided PGN.');
        return;
      }

      const headers = parser.getHeaders();
      const whiteName = overrideWhite || headers.White || 'White';
      const blackName = overrideBlack || headers.Black || 'Black';
      const resultStr = headers.Result || '*';
      setPlayers({ white: whiteName, black: blackName, result: resultStr });

      setIsAnalyzing(true);
      setProgress({ current: 0, total: verboseMoves.length });
      setAnalyzedMoves([]);
      setStats(null);
      setCurrentPly(0);

      try {
        const replay = new Chess();
        const sanHistory: string[] = [];
        const results: AnalyzedMove[] = [];

        let prevEval = await stockfish.evaluatePosition(replay.fen(), depth, 2);

        for (let i = 0; i < verboseMoves.length; i++) {
          const m = verboseMoves[i];
          const fenBefore = replay.fen();
          const moveObj = replay.move({
            from: m.from,
            to: m.to,
            promotion: m.promotion,
          });
          const fenAfter = replay.fen();
          sanHistory.push(moveObj.san);

          const postEval = await stockfish.evaluatePosition(fenAfter, depth, 2);

          const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion ?? ''}`;
          const prevClass = results[results.length - 1]?.classification;

          const analyzed = analyzeAndClassifyMove({
            ply: i + 1,
            moveNumber: Math.ceil((i + 1) / 2),
            color: moveObj.color,
            san: moveObj.san,
            uci,
            from: moveObj.from as Square,
            to: moveObj.to as Square,
            fenBefore,
            fenAfter,
            evalBefore: prevEval.primaryScore,
            evalAfter: postEval.primaryScore,
            bestMoveUci: prevEval.bestMove,
            bestPv: prevEval.primaryPv,
            refutationPv: postEval.primaryPv,
            secondBestEval: prevEval.secondBestScore,
            prevMoveClassification: prevClass,
            sanHistoryUpToMove: [...sanHistory],
          });

          results.push(analyzed);
          prevEval = postEval;
          setProgress({ current: i + 1, total: verboseMoves.length });
        }

        const reviewStats = computeGameReviewStats(results);
        setAnalyzedMoves(results);
        setStats(reviewStats);
        setCurrentPly(results.length);
        setPanelView('report');

        const mistakesToSave: MistakeDrillItem[] = results
          .filter(
            (m) =>
              m.classification === 'mistake' ||
              m.classification === 'miss' ||
              m.classification === 'blunder'
          )
          .map((m) => ({
            id: `${Date.now()}-${m.ply}-${m.uci}`,
            createdAt: Date.now(),
            fen: m.fenBefore,
            playerColor: m.color,
            playedSan: m.san,
            playedUci: m.uci,
            bestMoveUci: m.bestMoveUci,
            bestMoveSan: m.bestMoveSan,
            classification: m.classification,
            explanation: m.explanation,
            openingName: m.openingName,
            solvedCount: 0,
            attempts: 0,
          }));

        if (mistakesToSave.length > 0) {
          onSaveMistakes(mistakesToSave);
        }

        const openingFound = [...results].reverse().find((m) => m.openingName)?.openingName;
        onSaveGame({
          id: `${Date.now()}-${whiteName}-${blackName}`,
          date: Date.now(),
          whiteName,
          blackName,
          result: resultStr,
          pgn: pgnText,
          whiteAccuracy: reviewStats.whiteAccuracy,
          blackAccuracy: reviewStats.blackAccuracy,
          openingName: openingFound,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Analysis failed.');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [cancelFollowUp, exitVariation, depth, onSaveGame, onSaveMistakes]
  );

  useEffect(() => {
    if (initialPgn) {
      setPgnInput(initialPgn);
      runAnalysis(initialPgn, initialWhite, initialBlack);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPgn]);

  // Keyboard navigation + Escape to exit variation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        return;
      }
      if (e.key === 'Escape' && activeBranchId) {
        exitVariation();
        return;
      }
      if (activeBranch) {
        if (e.key === 'ArrowLeft') {
          if (branchStepIdx > 1) setBranchStepIdx(branchStepIdx - 1);
          else exitVariation();
        }
        if (e.key === 'ArrowRight' && branchStepIdx < activeBranch.moves.length) {
          setBranchStepIdx(branchStepIdx + 1);
        }
        return;
      }
      if (e.key === 'ArrowLeft') selectPly(currentPly - 1);
      if (e.key === 'ArrowRight') selectPly(currentPly + 1);
      if (e.key === 'Home') selectPly(0);
      if (e.key === 'End') selectPly(analyzedMoves.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [analyzedMoves.length, currentPly, selectPly, activeBranchId, activeBranch, branchStepIdx, exitVariation]);

  const currentMainMove = currentPly > 0 ? analyzedMoves[currentPly - 1] ?? null : null;
  const activeVariationMove =
    activeBranch && branchStepIdx > 0 ? activeBranch.moves[branchStepIdx - 1] ?? null : null;

  const currentMove = activeVariationMove ?? currentMainMove;

  const displayFen = useMemo(() => {
    if (isFollowUpPlaying && followUpFen) return followUpFen;
    if (isRetrying) {
      if (retrySolvedFen) return retrySolvedFen;
      if (currentMainMove) return currentMainMove.fenBefore;
    }
    if (activeVariationMove) return activeVariationMove.fenAfter;
    if (currentMainMove) return currentMainMove.fenAfter;
    return new Chess().fen();
  }, [
    activeVariationMove,
    currentMainMove,
    followUpFen,
    isFollowUpPlaying,
    isRetrying,
    retrySolvedFen,
  ]);

  const currentEval: EvalScore = currentMove
    ? currentMove.evalAfter
    : { type: 'cp', value: 20 };

  const activeOpening = useMemo(() => {
    for (let i = Math.min(currentPly, analyzedMoves.length) - 1; i >= 0; i--) {
      if (analyzedMoves[i].openingName) return analyzedMoves[i].openingName;
    }
    return undefined;
  }, [analyzedMoves, currentPly]);

  // Play a move inside a variation (runs full Stockfish + coachEngine analysis + optional Auto-Reply)
  const handleVariationMove = (from: string, to: string, promotion?: string): boolean => {
    if (isVariationThinking || isFollowUpPlaying) return false;

    const baseFen = displayFen;
    const chess = new Chess(baseFen);
    let moveObj;
    try {
      moveObj = chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moveObj) return false;

    if (moveObj.captured) soundFx.playCapture();
    else soundFx.playMove();

    const fenAfter = chess.fen();
    const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion ?? ''}`;
    setPunishPromptActive(false);

    // Determine target branch (append to activeBranch or fork a new branch)
    const anchor = activeBranch ? activeBranch.anchorPly : currentPly;
    const prefixMoves = activeBranch ? activeBranch.moves.slice(0, branchStepIdx) : [];
    const isAppending = activeBranch !== null && branchStepIdx === activeBranch.moves.length;

    const basePly = anchor + prefixMoves.length + 1;
    const prevMove = prefixMoves[prefixMoves.length - 1] ?? currentMainMove;
    const sanHistory = [
      ...analyzedMoves.slice(0, anchor).map((m) => m.san),
      ...prefixMoves.map((m) => m.san),
      moveObj.san,
    ];

    (async () => {
      setIsVariationThinking(true);
      try {
        const [evalBeforeRes, evalAfterRes] = await Promise.all([
          stockfish.evaluatePosition(baseFen, 10, 2),
          stockfish.evaluatePosition(fenAfter, 10, 2),
        ]);

        const analyzed = analyzeAndClassifyMove({
          ply: basePly,
          moveNumber: Math.ceil(basePly / 2),
          color: moveObj.color,
          san: moveObj.san,
          uci,
          from: moveObj.from as Square,
          to: moveObj.to as Square,
          fenBefore: baseFen,
          fenAfter,
          evalBefore: evalBeforeRes.primaryScore,
          evalAfter: evalAfterRes.primaryScore,
          bestMoveUci: evalBeforeRes.bestMove,
          bestPv: evalBeforeRes.primaryPv,
          refutationPv: evalAfterRes.primaryPv,
          secondBestEval: evalBeforeRes.secondBestScore,
          prevMoveClassification: prevMove?.classification,
          sanHistoryUpToMove: sanHistory,
        });

        let targetBranchId: string;
        let nextStepIdx: number;

        if (isAppending && activeBranch) {
          targetBranchId = activeBranch.id;
          nextStepIdx = activeBranch.moves.length + 1;
          setBranches((prev) =>
            prev.map((b) =>
              b.id === activeBranch.id ? { ...b, moves: [...b.moves, analyzed] } : b
            )
          );
        } else {
          const existingAtAnchor = branches.filter((b) => b.anchorPly === anchor).length;
          const label = String.fromCharCode(65 + (existingAtAnchor % 26));
          targetBranchId = `var-${Date.now()}`;
          const newBranch: VariationBranch = {
            id: targetBranchId,
            anchorPly: anchor,
            label,
            moves: [...prefixMoves, analyzed],
          };
          nextStepIdx = newBranch.moves.length;
          setBranches((prev) => [...prev, newBranch]);
        }

        setActiveBranchId(targetBranchId);
        setBranchStepIdx(nextStepIdx);

        if (loadVoiceEnabled()) {
          speakAsCoach('david', analyzed.playerEvalBubble, true, false, analyzed.classification);
        }

        // Auto-Reply by Stockfish if enabled
        if (autoReply && !chess.isGameOver() && evalAfterRes.bestMove) {
          await new Promise((r) => window.setTimeout(r, 350));
          const replyUci = evalAfterRes.bestMove;
          const replyChess = new Chess(fenAfter);
          try {
            const replyMoveObj = replyChess.move({
              from: replyUci.slice(0, 2),
              to: replyUci.slice(2, 4),
              promotion: replyUci[4],
            });
            if (replyMoveObj) {
              soundFx.playMove();
              const replyFenAfter = replyChess.fen();
              const replyPostEval = await stockfish.evaluatePosition(replyFenAfter, 10, 2);
              const replyPly = basePly + 1;

              const replyAnalyzed = analyzeAndClassifyMove({
                ply: replyPly,
                moveNumber: Math.ceil(replyPly / 2),
                color: replyMoveObj.color,
                san: replyMoveObj.san,
                uci: replyUci,
                from: replyMoveObj.from as Square,
                to: replyMoveObj.to as Square,
                fenBefore: fenAfter,
                fenAfter: replyFenAfter,
                evalBefore: evalAfterRes.primaryScore,
                evalAfter: replyPostEval.primaryScore,
                bestMoveUci: replyUci,
                bestPv: [replyUci],
                refutationPv: replyPostEval.primaryPv,
                prevMoveClassification: analyzed.classification,
                sanHistoryUpToMove: [...sanHistory, replyMoveObj.san],
              });

              setBranches((prev) =>
                prev.map((b) =>
                  b.id === targetBranchId
                    ? { ...b, moves: [...b.moves, replyAnalyzed] }
                    : b
                )
              );
              setBranchStepIdx(nextStepIdx + 1);
            }
          } catch {
            // ignore
          }
        }
      } finally {
        setIsVariationThinking(false);
      }
    })();

    return true;
  };

  // Explore Opportunity 1: Show Best Continuation (creates a variation with Stockfish's top 3-4 moves)
  const handleShowBestContinuation = async () => {
    if (!currentMove || isVariationThinking) return;
    cancelFollowUp();

    const isBad =
      currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'miss' ||
      currentMove.classification === 'blunder';

    const startFen = isBad ? currentMove.fenBefore : currentMove.fenAfter;
    const anchor = isBad ? Math.max(0, currentPly - 1) : currentPly;
    const pvLine = (isBad ? currentMove.bestPv : currentMove.refutationPv).slice(0, 4);

    if (pvLine.length === 0) return;

    setIsVariationThinking(true);
    try {
      const sim = new Chess(startFen);
      const varMoves: AnalyzedMove[] = [];
      let prevEval = await stockfish.evaluatePosition(startFen, 10, 2);
      const sanHistory = analyzedMoves.slice(0, anchor).map((m) => m.san);

      for (let i = 0; i < pvLine.length; i++) {
        const uci = pvLine[i];
        if (!uci || uci.length < 4) break;
        const fenBefore = sim.fen();
        let m;
        try {
          m = sim.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci[4],
          });
        } catch {
          break;
        }
        if (!m) break;

        const fenAfter = sim.fen();
        sanHistory.push(m.san);
        const postEval = await stockfish.evaluatePosition(fenAfter, 10, 2);
        const plyNum = anchor + i + 1;

        varMoves.push(
          analyzeAndClassifyMove({
            ply: plyNum,
            moveNumber: Math.ceil(plyNum / 2),
            color: m.color,
            san: m.san,
            uci,
            from: m.from as Square,
            to: m.to as Square,
            fenBefore,
            fenAfter,
            evalBefore: prevEval.primaryScore,
            evalAfter: postEval.primaryScore,
            bestMoveUci: uci,
            bestPv: pvLine.slice(i),
            refutationPv: postEval.primaryPv,
            sanHistoryUpToMove: [...sanHistory],
          })
        );
        prevEval = postEval;
      }

      if (varMoves.length > 0) {
        const existingAtAnchor = branches.filter((b) => b.anchorPly === anchor).length;
        const label = String.fromCharCode(65 + (existingAtAnchor % 26));
        const newId = `var-best-${Date.now()}`;
        setBranches((prev) => [
          ...prev,
          { id: newId, anchorPly: anchor, label, moves: varMoves },
        ]);
        setCurrentPly(anchor);
        setActiveBranchId(newId);
        setBranchStepIdx(1);

        if (loadVoiceEnabled()) {
          speakAsCoach('david', varMoves[0].playerEvalBubble, true, false, 'best');
        }
      }
    } finally {
      setIsVariationThinking(false);
    }
  };

  // Explore Opportunity 2: Punish Opponent's Mistake
  const handlePunishMistake = () => {
    cancelFollowUp();
    exitVariation();
    setPunishPromptActive(true);
    if (loadVoiceEnabled()) {
      speakAsCoach(
        'david',
        'Opponent left a tactical opening here! Find the punishing move on the board.',
        true,
        true
      );
    }
  };

  // Explore Opportunity 4: Save to My Drills
  const handleSaveToDrills = () => {
    if (!currentMove) return;
    const item: MistakeDrillItem = {
      id: `drill-${Date.now()}-${currentMove.ply}`,
      createdAt: Date.now(),
      fen: currentMove.fenBefore,
      playerColor: currentMove.color,
      playedSan: currentMove.san,
      playedUci: currentMove.uci,
      bestMoveUci: currentMove.bestMoveUci,
      bestMoveSan: currentMove.bestMoveSan,
      classification: currentMove.classification,
      explanation: currentMove.explanation,
      openingName: currentMove.openingName,
      solvedCount: 0,
      attempts: 0,
    };
    onSaveMistakes([item]);
    setSavedDrillToast('Saved to My Drills ✓');
    window.setTimeout(() => setSavedDrillToast(null), 2000);
  };

  const handleToggleFollowUp = () => {
    if (isFollowUpPlaying) {
      cancelFollowUp();
      return;
    }
    if (!currentMove) return;

    const isBad =
      currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'miss' ||
      currentMove.classification === 'blunder';

    const pvMoves = isBad && currentMove.refutationPv.length > 0
      ? currentMove.refutationPv.slice(0, 5)
      : currentMove.bestPv.slice(0, 5);

    const startFen = isBad ? currentMove.fenAfter : currentMove.fenBefore;
    if (pvMoves.length === 0) return;

    setIsFollowUpPlaying(true);
    const sim = new Chess(startFen);
    setFollowUpFen(sim.fen());

    let stepIdx = 0;
    const playStep = () => {
      if (stepIdx >= pvMoves.length) {
        if (followUpTimerRef.current) {
          window.clearInterval(followUpTimerRef.current);
          followUpTimerRef.current = null;
        }
        return;
      }
      const uci = pvMoves[stepIdx];
      if (uci && uci.length >= 4) {
        try {
          const from = uci.slice(0, 2);
          const to = uci.slice(2, 4);
          const m = sim.move({ from, to, promotion: uci[4] });
          if (m) {
            setFollowUpFen(sim.fen());
            setFollowUpArrows([
              {
                startSquare: from,
                endSquare: to,
                color: isBad ? '#ef4444' : '#10b981',
              },
            ]);
          }
        } catch {
          // ignore
        }
      }
      stepIdx++;
    };

    playStep();
    followUpTimerRef.current = window.setInterval(playStep, 950);
  };

  const handleRetryMove = (from: string, to: string, promotion?: string): boolean => {
    if (!isRetrying || !currentMainMove) return false;
    const uci = `${from}${to}${promotion ?? ''}`;
    try {
      const c = new Chess(currentMainMove.fenBefore);
      const m = c.move({ from, to, promotion });
      if (!m) return false;

      if (
        uci === currentMainMove.bestMoveUci ||
        uci.slice(0, 4) === currentMainMove.bestMoveUci.slice(0, 4)
      ) {
        setRetryStatus('correct');
        setRetrySolvedFen(c.fen());
        soundFx.playSuccess();
        return true;
      } else {
        setRetryStatus('wrong');
        soundFx.playError();
        return false;
      }
    } catch {
      return false;
    }
  };

  const jumpToNextKeyMoment = () => {
    const keySet = new Set(['brilliant', 'great', 'mistake', 'miss', 'blunder']);
    const next = analyzedMoves.find((m) => m.ply > currentPly && keySet.has(m.classification));
    if (next) {
      selectPly(next.ply);
    } else {
      const first = analyzedMoves.find((m) => keySet.has(m.classification));
      if (first) selectPly(first.ply);
    }
  };

  const arrows: Arrow[] = useMemo(() => {
    if (isFollowUpPlaying) return followUpArrows;
    if (isRetrying || !currentMove) return [];
    const list: Arrow[] = [];
    const isBad =
      currentMove.classification === 'inaccuracy' ||
      currentMove.classification === 'mistake' ||
      currentMove.classification === 'miss' ||
      currentMove.classification === 'blunder';

    if (isBad && currentMove.bestMoveUci && currentMove.bestMoveUci.length >= 4) {
      list.push({
        startSquare: currentMove.bestMoveUci.slice(0, 2),
        endSquare: currentMove.bestMoveUci.slice(2, 4),
        color: '#10b981',
      });
    }
    if (isBad && currentMove.refutationPv[0] && currentMove.refutationPv[0].length >= 4) {
      list.push({
        startSquare: currentMove.refutationPv[0].slice(0, 2),
        endSquare: currentMove.refutationPv[0].slice(2, 4),
        color: '#ef4444',
      });
    }
    return list;
  }, [currentMove, followUpArrows, isFollowUpPlaying, isRetrying]);

  const badge = useMemo(() => {
    if (isFollowUpPlaying || isRetrying || !currentMove) return null;
    return {
      square: currentMove.to,
      classification: currentMove.classification,
    };
  }, [currentMove, isFollowUpPlaying, isRetrying]);

  const canPunishOpponent = Boolean(
    currentMove &&
      (currentMove.classification === 'miss' ||
        currentMove.classification === 'mistake' ||
        currentMove.classification === 'blunder')
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      {/* Left Column: Board + EvalBar + Navigation */}
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#181b20] px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-200">{players.white}</span>
            <span className="text-slate-500">vs</span>
            <span className="font-bold text-slate-200">{players.black}</span>
            {players.result !== '*' && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-400">
                {players.result}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {panelView === 'walkthrough' && (
              <button
                type="button"
                onClick={() => setAutoReply((a) => !a)}
                className={`rounded-md border px-2 py-1 text-[11px] font-bold transition ${
                  autoReply
                    ? 'border-[#81b64c]/60 bg-[#81b64c]/15 text-[#a7dc72]'
                    : 'border-slate-700 bg-[#0f1115] text-slate-400'
                }`}
                title="Toggle automatic Stockfish reply inside variations"
              >
                Auto-Reply: {autoReply ? 'ON' : 'OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0f1115] px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              Flip
            </button>
          </div>
        </div>

        <div className="flex items-stretch gap-2.5">
          <EvalBar score={currentEval} orientation={orientation} />
          <div className="flex-1">
            <BoardView
              fen={displayFen}
              orientation={orientation}
              interactive={
                panelView === 'walkthrough' &&
                !isFollowUpPlaying &&
                !isVariationThinking &&
                !(isRetrying && retryStatus === 'correct')
              }
              playerColor={isRetrying && currentMainMove ? currentMainMove.color : undefined}
              onMove={isRetrying ? handleRetryMove : handleVariationMove}
              lastMove={
                !isRetrying && !isFollowUpPlaying && currentMove
                  ? { from: currentMove.from, to: currentMove.to }
                  : null
              }
              arrows={arrows}
              badge={badge}
            />
          </div>
        </div>

        {/* Navigation Controls */}
        {analyzedMoves.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#181b20] px-3 py-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => selectPly(0)}
                disabled={currentPly === 0 && !activeBranch}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="First move"
              >
                <ChevronFirst className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeBranch) {
                    if (branchStepIdx > 1) setBranchStepIdx(branchStepIdx - 1);
                    else exitVariation();
                  } else {
                    selectPly(currentPly - 1);
                  }
                }}
                disabled={currentPly === 0 && !activeBranch}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="Previous move"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-xs font-semibold text-slate-300">
                {activeBranch
                  ? `Var ${activeBranch.label} (${branchStepIdx}/${activeBranch.moves.length})`
                  : `${currentPly} / ${analyzedMoves.length}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (activeBranch) {
                    if (branchStepIdx < activeBranch.moves.length) {
                      setBranchStepIdx(branchStepIdx + 1);
                    }
                  } else {
                    selectPly(currentPly + 1);
                  }
                }}
                disabled={
                  activeBranch
                    ? branchStepIdx >= activeBranch.moves.length
                    : currentPly === analyzedMoves.length
                }
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="Next move"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => selectPly(analyzedMoves.length)}
                disabled={currentPly === analyzedMoves.length && !activeBranch}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="Last move"
              >
                <ChevronLast className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={jumpToNextKeyMoment}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Next Key Moment
            </button>
          </div>
        )}

        {/* Advantage Graph */}
        {panelView !== 'report' && (
          <EvalGraph
            moves={analyzedMoves}
            currentPly={currentPly}
            onSelectPly={selectPly}
          />
        )}
      </div>

      {/* Right Column: Report Sidebar OR Setup / Walkthrough */}
      {panelView === 'report' && stats ? (
        <div className="flex justify-center lg:justify-start">
          <GameReviewReport
            stats={stats}
            moves={analyzedMoves}
            whiteName={players.white}
            blackName={players.black}
            currentPly={currentPly}
            onSelectPly={(ply) => selectPly(ply)}
            onStartReview={() => {
              selectPly(1);
              setPanelView('walkthrough');
            }}
            onNewGame={() => onNewGame?.()}
            onBack={() => setPanelView('setup')}
            onInspectBoard={() => setPanelView('walkthrough')}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {panelView === 'walkthrough' && stats && (
            <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#21242b] px-4 py-2.5 shadow-lg">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPanelView('report')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#81b64c] hover:underline"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Report Card
                </button>
                {activeBranch && (
                  <button
                    type="button"
                    onClick={exitVariation}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#81b64c] px-2.5 py-1 text-xs font-extrabold text-slate-950 hover:bg-[#8ec458]"
                  >
                    <CornerDownRight className="h-3.5 w-3.5" />
                    Back to Main Game (Esc)
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPanelView('setup')}
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                Load New PGN
              </button>
            </div>
          )}

          {/* PGN Import & Sample Games */}
          {panelView === 'setup' && (
            <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Load PGN or Sample Game
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-400">Depth:</span>
                  {[
                    { label: 'Fast (9)', val: 9 },
                    { label: 'Standard (11)', val: 11 },
                    { label: 'Deep (14)', val: 14 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setDepth(opt.val)}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        depth === opt.val
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0f1115] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SAMPLE_PGNS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setPgnInput(sample.pgn);
                      runAnalysis(sample.pgn);
                    }}
                    className="rounded-lg border border-slate-800 bg-[#0f1115] p-2.5 text-left transition hover:border-emerald-500/50 disabled:opacity-50"
                  >
                    <div className="text-[10px] font-bold uppercase text-amber-400">
                      {sample.tag}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-slate-200">
                      {sample.title}
                    </div>
                  </button>
                ))}
              </div>

              <textarea
                value={pgnInput}
                onChange={(e) => setPgnInput(e.target.value)}
                rows={3}
                placeholder="Paste PGN here..."
                className="w-full rounded-lg border border-slate-700/80 bg-[#0f1115] p-2.5 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                {errorMsg ? (
                  <span className="text-xs font-medium text-rose-400">{errorMsg}</span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    100% client-side Stockfish WASM analysis
                  </span>
                )}
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => runAnalysis(pgnInput)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Analyzing ({progress.current}/{progress.total})
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Analyze Game
                    </>
                  )}
                </button>
              </div>

              {isAnalyzing && progress.total > 0 && (
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200"
                      style={{
                        width: `${Math.round((progress.current / progress.total) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Punish Prompt Banner */}
          {punishPromptActive && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200">
              Opponent left a tactical opening here—drag the punishing move directly on the board!
            </div>
          )}

          {/* Coach Panel */}
          {analyzedMoves.length > 0 && (
            <CoachPanel
              mode="review"
              move={currentMove}
              isThinking={isVariationThinking}
              openingName={activeOpening}
              isFollowUpPlaying={isFollowUpPlaying}
              onToggleFollowUp={handleToggleFollowUp}
              isRetrying={isRetrying}
              retryStatus={retryStatus}
              onStartRetry={() => {
                cancelFollowUp();
                exitVariation();
                setIsRetrying(true);
                setRetryStatus('idle');
                setRetrySolvedFen(null);
              }}
              onCancelRetry={() => {
                setIsRetrying(false);
                setRetryStatus('idle');
                setRetrySolvedFen(null);
              }}
            />
          )}

          {/* Explore Opportunities Action Strip */}
          {panelView === 'walkthrough' && analyzedMoves.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#21242b] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  <GitBranch className="h-3.5 w-3.5 text-[#81b64c]" />
                  Explore Opportunities
                </span>
                {savedDrillToast && (
                  <span className="text-[11px] font-bold text-[#a7dc72]">
                    {savedDrillToast}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!currentMove || isVariationThinking}
                  onClick={handleShowBestContinuation}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#16181d] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-[#81b64c] disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#81b64c]" />
                  Show Best Continuation
                </button>

                {canPunishOpponent && (
                  <button
                    type="button"
                    onClick={handlePunishMistake}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Punish Opponent&apos;s Mistake
                  </button>
                )}

                {onPlayFromFen && (
                  <button
                    type="button"
                    onClick={() => onPlayFromFen(displayFen)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#81b64c] px-3 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-[#8ec458]"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    Play Out From Here vs. Coach
                  </button>
                )}

                <button
                  type="button"
                  disabled={!currentMove}
                  onClick={handleSaveToDrills}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#16181d] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-amber-500/50 disabled:opacity-40"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-amber-400" />
                  Save to My Drills
                </button>
              </div>
            </div>
          )}

          {/* Move List + Multi-Branch Indented Tree */}
          {analyzedMoves.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Moves &amp; Variations
                </h3>
                <span className="text-[11px] text-slate-500">
                  Drag any piece on board to explore
                </span>
              </div>

              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1 text-xs">
                <div className="grid grid-cols-2 gap-1.5">
                  {analyzedMoves.map((m) => {
                    const meta = CLASSIFICATION_META[m.classification];
                    const active = !activeBranch && m.ply === currentPly;
                    const plyBranches = branches.filter((b) => b.anchorPly === m.ply);
                    const isCollapsed = Boolean(collapsedAnchors[m.ply]);

                    return (
                      <React.Fragment key={m.ply}>
                        <button
                          type="button"
                          onClick={() => selectPly(m.ply)}
                          className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/15'
                              : 'border-slate-800/80 bg-[#0f1115] hover:border-slate-700'
                          }`}
                        >
                          <span className="font-mono font-medium text-slate-200">
                            <span className="mr-1.5 text-slate-500">
                              {m.moveNumber}
                              {m.color === 'w' ? '.' : '...'}
                            </span>
                            {m.san}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                            style={{ color: meta.color, backgroundColor: meta.bgColor }}
                          >
                            {meta.symbol}
                          </span>
                        </button>

                        {plyBranches.length > 0 && (
                          <div className="col-span-2 ml-3 space-y-1 border-l-2 border-[#81b64c]/40 pl-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedAnchors((prev) => ({
                                  ...prev,
                                  [m.ply]: !prev[m.ply],
                                }))
                              }
                              className="text-[10px] font-bold text-[#81b64c] hover:underline"
                            >
                              {isCollapsed
                                ? `Show ${plyBranches.length} variation${plyBranches.length > 1 ? 's' : ''}`
                                : `Hide variations (${plyBranches.length})`}
                            </button>

                            {!isCollapsed &&
                              plyBranches.map((br) => (
                                <div
                                  key={br.id}
                                  className={`flex flex-wrap items-center gap-1 rounded-md border px-2 py-1 ${
                                    activeBranchId === br.id
                                      ? 'border-[#81b64c]/60 bg-[#81b64c]/10'
                                      : 'border-slate-800 bg-[#0f1115]/80'
                                  }`}
                                >
                                  <span className="mr-1 font-mono text-[10px] font-extrabold text-[#81b64c]">
                                    {br.label}:
                                  </span>
                                  {br.moves.map((vm, idx) => {
                                    const vMeta = CLASSIFICATION_META[vm.classification];
                                    const vActive =
                                      activeBranchId === br.id && branchStepIdx === idx + 1;
                                    return (
                                      <button
                                        key={`${br.id}-${idx}`}
                                        type="button"
                                        onClick={() => {
                                          setCurrentPly(br.anchorPly);
                                          setActiveBranchId(br.id);
                                          setBranchStepIdx(idx + 1);
                                        }}
                                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] ${
                                          vActive
                                            ? 'bg-[#81b64c] font-bold text-slate-950'
                                            : 'text-slate-300 hover:bg-slate-800'
                                        }`}
                                      >
                                        <span>{vm.san}</span>
                                        <span
                                          className="text-[9px]"
                                          style={{
                                            color: vActive ? '#0f1115' : vMeta.color,
                                          }}
                                        >
                                          {vMeta.symbol}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ))}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Recent Saved Games */}
          {panelView === 'setup' && savedGames.length > 0 && !isAnalyzing && (
            <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Recent Reviewed Games
              </h3>
              <div className="space-y-1.5">
                {savedGames.slice(0, 5).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setPgnInput(g.pgn);
                      runAnalysis(g.pgn, g.whiteName, g.blackName);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-left text-xs hover:border-slate-700"
                  >
                    <div className="truncate">
                      <span className="font-semibold text-slate-200">
                        {g.whiteName} vs {g.blackName}
                      </span>
                      {g.openingName && (
                        <span className="ml-2 text-slate-500">{g.openingName}</span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-emerald-400">
                      <span>{g.whiteAccuracy}%</span>
                      <span className="text-slate-600">/</span>
                      <span>{g.blackAccuracy}%</span>
                      <Play className="h-3 w-3 text-slate-400" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
