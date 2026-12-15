import React, { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from 'react-chessboard';
import { CLASSIFICATION_META } from '../engine/coachEngine';
import type { MoveClassification } from '../types/chess';

export interface BoardBadge {
  square: string;
  classification: MoveClassification;
}

interface BoardViewProps {
  fen: string;
  orientation?: 'white' | 'black';
  interactive?: boolean;
  playerColor?: 'w' | 'b';
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  lastMove?: { from: string; to: string } | null;
  arrows?: Arrow[];
  badge?: BoardBadge | null;
  hintSquare?: string | null;
  hintTargetSquares?: string[];
  highlightSquares?: Record<string, React.CSSProperties>;
}

export const BoardView: React.FC<BoardViewProps> = ({
  fen,
  orientation = 'white',
  interactive = true,
  playerColor,
  onMove,
  lastMove,
  arrows = [],
  badge = null,
  hintSquare = null,
  hintTargetSquares = [],
  highlightSquares = {},
}) => {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: 'w' | 'b';
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalMovesForSelected = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, boolean>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [chess, selectedSquare, interactive]);

  const kingInCheckSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = board[r][f];
        if (p && p.type === 'k' && p.color === turn) {
          return `${files[f]}${8 - r}`;
        }
      }
    }
    return null;
  }, [chess]);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = { ...highlightSquares };

    if (lastMove) {
      styles[lastMove.from] = {
        ...styles[lastMove.from],
        backgroundColor: 'rgba(245, 246, 130, 0.65)',
      };
      styles[lastMove.to] = {
        ...styles[lastMove.to],
        backgroundColor: 'rgba(245, 246, 130, 0.72)',
      };
    }

    for (const sq of hintTargetSquares) {
      styles[sq] = {
        ...styles[sq],
        backgroundColor: 'rgba(235, 97, 80, 0.55)',
      };
    }

    if (hintSquare) {
      styles[hintSquare] = {
        ...styles[hintSquare],
        boxShadow: 'inset 0 0 0 3px #10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.25)',
      };
    }

    if (selectedSquare) {
      styles[selectedSquare] = {
        ...styles[selectedSquare],
        backgroundColor: 'rgba(16, 185, 129, 0.35)',
      };
    }

    for (const [sq, isCapture] of legalMovesForSelected.entries()) {
      styles[sq] = {
        ...styles[sq],
        background: isCapture
          ? 'radial-gradient(circle, transparent 58%, rgba(16, 185, 129, 0.55) 60%)'
          : 'radial-gradient(circle, rgba(16, 185, 129, 0.55) 22%, transparent 24%)',
      };
    }

    if (kingInCheckSquare) {
      styles[kingInCheckSquare] = {
        ...styles[kingInCheckSquare],
        background:
          'radial-gradient(circle, rgba(239, 68, 68, 0.85) 0%, rgba(239, 68, 68, 0.35) 65%, transparent 100%)',
      };
    }

    return styles;
  }, [highlightSquares, lastMove, hintTargetSquares, hintSquare, selectedSquare, legalMovesForSelected, kingInCheckSquare]);

  const attemptMove = (from: string, to: string): boolean => {
    if (!interactive || !onMove) return false;
    if (playerColor && chess.turn() !== playerColor) return false;

    const moves = chess.moves({ square: from as Square, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return false;

    const isPromo = matching.some((m) => Boolean(m.promotion));
    if (isPromo) {
      setPendingPromotion({ from, to, color: chess.turn() });
      setSelectedSquare(null);
      return true;
    }

    const ok = onMove(from, to);
    if (ok) setSelectedSquare(null);
    return ok;
  };

  const handlePieceDrop = ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
    if (!targetSquare || sourceSquare === targetSquare) return false;
    return attemptMove(sourceSquare, targetSquare);
  };

  const handleSquareClick = ({ square }: SquareHandlerArgs) => {
    if (!interactive || !onMove) return;
    if (playerColor && chess.turn() !== playerColor) return;

    if (selectedSquare && legalMovesForSelected.has(square)) {
      attemptMove(selectedSquare, square);
      return;
    }

    const piece = chess.get(square as Square);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(selectedSquare === square ? null : square);
    } else {
      setSelectedSquare(null);
    }
  };

  const badgeMeta = badge ? CLASSIFICATION_META[badge.classification] : null;

  return (
    <div className="relative aspect-square w-full touch-none select-none overflow-hidden rounded-xl border border-slate-800 shadow-2xl">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation,
          allowDragging: interactive,
          allowDrawingArrows: true,
          arrows,
          animationDurationInMs: 180,
          darkSquareStyle: { backgroundColor: '#769656' },
          lightSquareStyle: { backgroundColor: '#eeeed2' },
          darkSquareNotationStyle: { color: '#eeeed2', fontSize: '11px', fontWeight: 700 },
          lightSquareNotationStyle: { color: '#769656', fontSize: '11px', fontWeight: 700 },
          squareStyles,
          onPieceDrop: handlePieceDrop,
          onSquareClick: handleSquareClick,
          squareRenderer: ({ square, children }) => {
            const showBadge = badge && badge.square === square && badgeMeta;
            return (
              <div className="relative h-full w-full">
                {children}
                {showBadge && (
                  <div
                    className="pointer-events-none absolute top-0.5 right-0.5 z-20 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#16181d] px-1 text-[10px] font-extrabold shadow-md"
                    style={{
                      backgroundColor: badgeMeta.color,
                      color: '#0f1115',
                    }}
                    title={badgeMeta.label}
                  >
                    {badgeMeta.symbol}
                  </div>
                )}
              </div>
            );
          },
        }}
      />

      {pendingPromotion && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-xs">
          <div className="rounded-xl border border-slate-700 bg-[#181b20] p-4 shadow-2xl">
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-300">
              Choose Promotion
            </p>
            <div className="flex gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => {
                const labels: Record<string, string> = {
                  q: '♕ Queen',
                  r: '♖ Rook',
                  b: '♗ Bishop',
                  n: '♘ Knight',
                };
                return (
                  <button
                    key={promo}
                    type="button"
                    onClick={() => {
                      onMove?.(pendingPromotion.from, pendingPromotion.to, promo);
                      setPendingPromotion(null);
                    }}
                    className="rounded-lg border border-slate-700 bg-[#0f1115] px-3 py-2 text-sm font-semibold text-slate-100 transition hover:border-emerald-500 hover:bg-emerald-500/10"
                  >
                    {labels[promo]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
