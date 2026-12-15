import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlipVertical2,
  Loader2,
  Play,
  SkipForward,
  Sparkles,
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
import { BoardView } from './BoardView';
import { CoachPanel } from './CoachPanel';
import { EvalBar } from './EvalBar';
import { EvalGraph } from './EvalGraph';
import { GameReviewReport } from './GameReviewReport';

interface ReviewModeProps {
  initialPgn?: string | null;
  initialWhite?: string;
  initialBlack?: string;
  onSaveMistakes: (items: MistakeDrillItem[]) => void;
  onSaveGame: (record: SavedGameRecord) => void;
  savedGames: SavedGameRecord[];
  onNewGame?: () => void;
}

export const ReviewMode: React.FC<ReviewModeProps> = ({
  initialPgn,
  initialWhite,
  initialBlack,
  onSaveMistakes,
  onSaveGame,
  savedGames,
  onNewGame,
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

  // Interactive Coach tools: Follow-Up & Retry
  const [isFollowUpPlaying, setIsFollowUpPlaying] = useState(false);
  const [followUpFen, setFollowUpFen] = useState<string | null>(null);
  const [followUpArrows, setFollowUpArrows] = useState<Arrow[]>([]);
  const followUpTimerRef = useRef<number | null>(null);

  const [isRetrying, setIsRetrying] = useState(false);
  const [retryStatus, setRetryStatus] = useState<'idle' | 'wrong' | 'correct'>('idle');
  const [retrySolvedFen, setRetrySolvedFen] = useState<string | null>(null);

  const cancelFollowUp = useCallback(() => {
    if (followUpTimerRef.current) {
      window.clearInterval(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
    setIsFollowUpPlaying(false);
    setFollowUpFen(null);
    setFollowUpArrows([]);
  }, []);

  const selectPly = useCallback(
    (ply: number) => {
      cancelFollowUp();
      setIsRetrying(false);
      setRetryStatus('idle');
      setRetrySolvedFen(null);
      setCurrentPly(Math.max(0, Math.min(ply, analyzedMoves.length)));
    },
    [analyzedMoves.length, cancelFollowUp]
  );

  const runAnalysis = useCallback(
    async (pgnText: string, overrideWhite?: string, overrideBlack?: string) => {
      cancelFollowUp();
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

        // Initial position evaluation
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

        // Save Mistakes, Misses, and Blunders to Mode C drills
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
    [cancelFollowUp, depth, onSaveGame, onSaveMistakes]
  );

  useEffect(() => {
    if (initialPgn) {
      setPgnInput(initialPgn);
      runAnalysis(initialPgn, initialWhite, initialBlack);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPgn]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
        return;
      }
      if (e.key === 'ArrowLeft') selectPly(currentPly - 1);
      if (e.key === 'ArrowRight') selectPly(currentPly + 1);
      if (e.key === 'Home') selectPly(0);
      if (e.key === 'End') selectPly(analyzedMoves.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [analyzedMoves.length, currentPly, selectPly]);

  const currentMove = currentPly > 0 ? analyzedMoves[currentPly - 1] ?? null : null;

  const displayFen = useMemo(() => {
    if (isFollowUpPlaying && followUpFen) return followUpFen;
    if (isRetrying) {
      if (retrySolvedFen) return retrySolvedFen;
      if (currentMove) return currentMove.fenBefore;
    }
    if (currentMove) return currentMove.fenAfter;
    return new Chess().fen();
  }, [currentMove, followUpFen, isFollowUpPlaying, isRetrying, retrySolvedFen]);

  const currentEval: EvalScore = currentMove
    ? currentMove.evalAfter
    : { type: 'cp', value: 20 };

  const activeOpening = useMemo(() => {
    for (let i = Math.min(currentPly, analyzedMoves.length) - 1; i >= 0; i--) {
      if (analyzedMoves[i].openingName) return analyzedMoves[i].openingName;
    }
    return undefined;
  }, [analyzedMoves, currentPly]);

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
    if (!isRetrying || !currentMove) return false;
    const uci = `${from}${to}${promotion ?? ''}`;
    try {
      const c = new Chess(currentMove.fenBefore);
      const m = c.move({ from, to, promotion });
      if (!m) return false;

      if (
        uci === currentMove.bestMoveUci ||
        uci.slice(0, 4) === currentMove.bestMoveUci.slice(0, 4)
      ) {
        setRetryStatus('correct');
        setRetrySolvedFen(c.fen());
        return true;
      } else {
        setRetryStatus('wrong');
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
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0f1115] px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
          >
            <FlipVertical2 className="h-3.5 w-3.5" />
            Flip
          </button>
        </div>

        <div className="flex items-stretch gap-2.5">
          <div className="w-7">
            <EvalBar score={currentEval} orientation={orientation} />
          </div>
          <div className="flex-1">
            <BoardView
              fen={displayFen}
              orientation={orientation}
              interactive={isRetrying && retryStatus !== 'correct'}
              playerColor={isRetrying && currentMove ? currentMove.color : undefined}
              onMove={handleRetryMove}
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
                disabled={currentPly === 0}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="First move"
              >
                <ChevronFirst className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => selectPly(currentPly - 1)}
                disabled={currentPly === 0}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="Previous move"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-xs font-semibold text-slate-300">
                {currentPly} / {analyzedMoves.length}
              </span>
              <button
                type="button"
                onClick={() => selectPly(currentPly + 1)}
                disabled={currentPly === analyzedMoves.length}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
                title="Next move"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => selectPly(analyzedMoves.length)}
                disabled={currentPly === analyzedMoves.length}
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

        {/* Advantage Graph (shown in setup/walkthrough; report has its own built-in chart) */}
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
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#21242b] px-4 py-2.5">
            <button
              type="button"
              onClick={() => setPanelView('report')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#81b64c] hover:underline"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to Report Card
            </button>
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
                  style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
        )}

        {/* Coach Panel */}
        {analyzedMoves.length > 0 && (
          <CoachPanel
            mode="review"
            move={currentMove}
            openingName={activeOpening}
            isFollowUpPlaying={isFollowUpPlaying}
            onToggleFollowUp={handleToggleFollowUp}
            isRetrying={isRetrying}
            retryStatus={retryStatus}
            onStartRetry={() => {
              cancelFollowUp();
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

        {/* Move List */}
        {analyzedMoves.length > 0 && (
          <div className="rounded-xl border border-slate-800 bg-[#181b20] p-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Moves
            </h3>
            <div className="grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto pr-1 text-xs">
              {analyzedMoves.map((m) => {
                const meta = CLASSIFICATION_META[m.classification];
                const active = m.ply === currentPly;
                return (
                  <button
                    key={m.ply}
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
                );
              })}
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
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-emerald-400">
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
