import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Crown, FlipVertical2, Microscope, RotateCcw } from 'lucide-react';
import type { Arrow } from 'react-chessboard';
import { ENDGAME_SCENARIOS } from '../data/lessons';
import { formatEval, uciToSan } from '../engine/coachEngine';
import { stockfish, type EngineLine } from '../engine/stockfishWorker';
import type { EvalScore } from '../types/chess';
import { soundFx } from '../utils/sound';
import { BoardView } from './BoardView';
import { EvalBar } from './EvalBar';

interface AnalysisViewProps {
  initialFen?: string | null;
  initialMode?: 'analysis' | 'classroom' | 'endgames';
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  initialFen,
  initialMode = 'analysis',
}) => {
  const chessRef = useRef<Chess>(new Chess(initialFen || undefined));
  const [fen, setFen] = useState<string>(chessRef.current.fen());
  const [fenInput, setFenInput] = useState<string>(chessRef.current.fen());
  const [fenError, setFenError] = useState<string | null>(null);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [evalScore, setEvalScore] = useState<EvalScore>({ type: 'cp', value: 20 });
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [playVsEngine, setPlayVsEngine] = useState(initialMode === 'endgames');
  const [activeEndgameTitle, setActiveEndgameTitle] = useState<string | null>(null);

  const evaluateCurrent = useCallback(async (targetFen: string) => {
    setIsEvaluating(true);
    try {
      const res = await stockfish.evaluatePosition(targetFen, 12, 3);
      setEvalScore(res.primaryScore);
      setLines(res.lines);
    } catch {
      // ignore
    } finally {
      setIsEvaluating(false);
    }
  }, []);

  useEffect(() => {
    if (initialFen) {
      try {
        chessRef.current = new Chess(initialFen);
        const f = chessRef.current.fen();
        setFen(f);
        setFenInput(f);
        evaluateCurrent(f);
      } catch {
        // ignore invalid fen
      }
    } else {
      evaluateCurrent(chessRef.current.fen());
    }
  }, [initialFen, evaluateCurrent]);

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    let moveObj;
    try {
      moveObj = chessRef.current.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moveObj) return false;

    if (moveObj.captured) soundFx.playCapture();
    else soundFx.playMove();

    const nextFen = chessRef.current.fen();
    setFen(nextFen);
    setFenInput(nextFen);

    if (playVsEngine && !chessRef.current.isGameOver()) {
      (async () => {
        setIsEvaluating(true);
        try {
          const { moveUci } = await stockfish.getBotMove(nextFen, {
            elo: 2000,
            depth: 11,
            noiseChance: 0,
          });
          if (moveUci && moveUci.length >= 4) {
            const m = chessRef.current.move({
              from: moveUci.slice(0, 2) as Square,
              to: moveUci.slice(2, 4) as Square,
              promotion: moveUci[4],
            });
            if (m) {
              soundFx.playMove();
              const afterBotFen = chessRef.current.fen();
              setFen(afterBotFen);
              setFenInput(afterBotFen);
              await evaluateCurrent(afterBotFen);
              return;
            }
          }
        } finally {
          setIsEvaluating(false);
        }
      })();
    } else {
      evaluateCurrent(nextFen);
    }
    return true;
  };

  const handleLoadFen = () => {
    setFenError(null);
    try {
      chessRef.current = new Chess(fenInput.trim());
      const f = chessRef.current.fen();
      setFen(f);
      setActiveEndgameTitle(null);
      evaluateCurrent(f);
    } catch {
      setFenError('Invalid FEN string.');
    }
  };

  const handleLoadEndgame = (scenario: (typeof ENDGAME_SCENARIOS)[number]) => {
    chessRef.current = new Chess(scenario.fen);
    const f = chessRef.current.fen();
    setFen(f);
    setFenInput(f);
    setPlayVsEngine(true);
    setActiveEndgameTitle(scenario.title);
    setOrientation(scenario.playerColor === 'w' ? 'white' : 'black');
    evaluateCurrent(f);
  };

  const arrows: Arrow[] = useMemo(() => {
    const first = lines[0]?.pv[0];
    if (!first || first.length < 4) return [];
    return [
      {
        startSquare: first.slice(0, 2),
        endSquare: first.slice(2, 4),
        color: '#81b64c',
      },
    ];
  }, [lines]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      {/* Left: EvalBar + Board */}
      <div className="space-y-3">
        <div className="flex items-stretch">
          <EvalBar score={evalScore} orientation={orientation} />
          <div className="flex-1">
            <BoardView
              fen={fen}
              orientation={orientation}
              interactive={true}
              onMove={handleMove}
              arrows={arrows}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#21242b] px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
              className="inline-flex items-center gap-1 rounded-lg bg-[#16181d] px-2.5 py-1.5 font-semibold text-slate-300 hover:text-white"
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              Flip
            </button>
            <button
              type="button"
              onClick={() => {
                chessRef.current = new Chess();
                const f = chessRef.current.fen();
                setFen(f);
                setFenInput(f);
                setActiveEndgameTitle(null);
                evaluateCurrent(f);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#16181d] px-2.5 py-1.5 font-semibold text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-200">
            <input
              type="checkbox"
              checked={playVsEngine}
              onChange={(e) => setPlayVsEngine(e.target.checked)}
              className="accent-[#81b64c]"
            />
            Spar vs. Stockfish
          </label>
        </div>
      </div>

      {/* Right: Engine Lines + FEN Setup + Endgame Scenarios */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Microscope className="h-4 w-4 text-[#81b64c]" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                {activeEndgameTitle ? `Endgame: ${activeEndgameTitle}` : 'Stockfish 19 Analysis'}
              </h3>
            </div>
            <span className="font-mono text-xs font-bold text-[#81b64c]">
              {isEvaluating ? 'Calculating...' : formatEval(evalScore)}
            </span>
          </div>

          <div className="space-y-1.5">
            {lines.map((line) => {
              const previewSan = line.pv
                .slice(0, 5)
                .reduce<{ fen: string; sans: string[] }>(
                  (acc, uci) => {
                    const san = uciToSan(acc.fen, uci);
                    try {
                      const c = new Chess(acc.fen);
                      c.move({
                        from: uci.slice(0, 2),
                        to: uci.slice(2, 4),
                        promotion: uci[4],
                      });
                      return { fen: c.fen(), sans: [...acc.sans, san] };
                    } catch {
                      return acc;
                    }
                  },
                  { fen, sans: [] }
                )
                .sans.join(' ');

              return (
                <div
                  key={line.multipv}
                  className="flex items-center gap-2.5 rounded-lg bg-[#16181d] px-3 py-2 text-xs"
                >
                  <span className="w-12 shrink-0 font-mono font-bold text-amber-400">
                    {formatEval(line.score)}
                  </span>
                  <span className="truncate font-mono text-slate-200">{previewSan}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Classroom / FEN Loader */}
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-4">
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
            Classroom / Custom FEN Loader
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={fenInput}
              onChange={(e) => setFenInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-700 bg-[#16181d] px-3 py-2 font-mono text-xs text-slate-200 focus:border-[#81b64c] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleLoadFen}
              className="rounded-lg bg-[#81b64c] px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-[#8ec458]"
            >
              Load FEN
            </button>
          </div>
          {fenError && <p className="mt-1.5 text-xs text-rose-400">{fenError}</p>}
        </div>

        {/* Endgame Practice Scenarios */}
        <div className="rounded-2xl border border-slate-800 bg-[#21242b] p-4">
          <div className="mb-2.5 flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Endgame Scenarios vs. Stockfish
            </h3>
          </div>
          <div className="space-y-2">
            {ENDGAME_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleLoadEndgame(sc)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-[#16181d] px-3.5 py-2.5 text-left transition hover:border-[#81b64c]"
              >
                <div>
                  <div className="text-xs font-bold text-slate-100">{sc.title}</div>
                  <div className="text-[11px] text-slate-400">{sc.description}</div>
                </div>
                <span className="rounded-md bg-[#81b64c]/20 px-2 py-1 text-[10px] font-bold text-[#a7dc72]">
                  Practice
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
