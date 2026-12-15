import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { matchOpening } from '../data/openings';
import { stockfish } from './stockfishWorker';
import type {
  AnalyzedMove,
  EvalScore,
  GameReviewStats,
  MoveClassification,
  PhaseGrade,
  TacticalMotif,
  VisualHintData,
} from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export const CLASSIFICATION_META: Record<
  MoveClassification,
  {
    label: string;
    symbol: string;
    color: string;
    bgColor: string;
    borderColor: string;
    description: string;
  }
> = {
  brilliant: {
    label: 'Brilliant',
    symbol: '!!',
    color: '#22d3ee',
    bgColor: 'rgba(34, 211, 238, 0.16)',
    borderColor: 'rgba(34, 211, 238, 0.45)',
    description: 'A daring sacrifice that maintains or improves your advantage.',
  },
  great: {
    label: 'Great',
    symbol: '!',
    color: '#38bdf8',
    bgColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: 'rgba(56, 189, 248, 0.45)',
    description: 'The only move in the position that preserves the evaluation.',
  },
  best: {
    label: 'Best',
    symbol: '★',
    color: '#10b981',
    bgColor: 'rgba(16, 185, 129, 0.16)',
    borderColor: 'rgba(16, 185, 129, 0.45)',
    description: 'Matches the engine’s top choice.',
  },
  excellent: {
    label: 'Excellent',
    symbol: '👍',
    color: '#34d399',
    bgColor: 'rgba(52, 211, 153, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.4)',
    description: 'Nearly as strong as the absolute best move.',
  },
  good: {
    label: 'Good',
    symbol: '✓',
    color: '#86efac',
    bgColor: 'rgba(134, 239, 172, 0.12)',
    borderColor: 'rgba(134, 239, 172, 0.35)',
    description: 'A solid, playable move.',
  },
  book: {
    label: 'Book',
    symbol: '📖',
    color: '#d97706',
    bgColor: 'rgba(217, 119, 6, 0.16)',
    borderColor: 'rgba(217, 119, 6, 0.45)',
    description: 'Established opening theory.',
  },
  inaccuracy: {
    label: 'Inaccuracy',
    symbol: '?!',
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: 'rgba(245, 158, 11, 0.45)',
    description: 'Slightly weakens your position.',
  },
  mistake: {
    label: 'Mistake',
    symbol: '?',
    color: '#fb923c',
    bgColor: 'rgba(251, 146, 60, 0.16)',
    borderColor: 'rgba(251, 146, 60, 0.45)',
    description: 'A clear error that gives away significant advantage.',
  },
  miss: {
    label: 'Miss',
    symbol: '✖',
    color: '#f43f5e',
    bgColor: 'rgba(244, 63, 94, 0.16)',
    borderColor: 'rgba(244, 63, 94, 0.45)',
    description: 'Missed a chance to punish your opponent’s mistake.',
  },
  blunder: {
    label: 'Blunder',
    symbol: '??',
    color: '#ef4444',
    bgColor: 'rgba(239, 68, 68, 0.18)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
    description: 'A severe error that drops material or allows checkmate.',
  },
};

export function evalToWinPct(score: EvalScore, perspective: Color): number {
  let whiteWinPct: number;
  if (score.type === 'mate') {
    if (score.value === 0) {
      whiteWinPct = 50;
    } else if (score.value > 0) {
      whiteWinPct = 100 - Math.min(score.value, 20) * 0.05;
    } else {
      whiteWinPct = Math.min(Math.abs(score.value), 20) * 0.05;
    }
  } else {
    const clampedCp = Math.max(-2000, Math.min(2000, score.value));
    whiteWinPct = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clampedCp)) - 1);
  }
  return perspective === 'w' ? whiteWinPct : 100 - whiteWinPct;
}

export function formatEval(score: EvalScore): string {
  if (score.type === 'mate') {
    const sign = score.value > 0 ? '+' : '-';
    return `${sign}M${Math.abs(score.value)}`;
  }
  const pawns = score.value / 100;
  const sign = pawns > 0.05 ? '+' : '';
  return `${sign}${pawns.toFixed(1)}`;
}

export function uciToSan(fen: string, uci: string): string {
  if (!uci || uci.length < 4) return uci || '';
  try {
    const chess = new Chess(fen);
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    const move = chess.move({ from, to, promotion });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

function sqToCoords(sq: string): [number, number] {
  const file = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rank = parseInt(sq[1], 10) - 1;
  return [file, rank];
}

function coordsToSq(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES[file]}${rank + 1}` as Square;
}

function getMaterialCount(chess: Chess, color: Color): number {
  const board = chess.board();
  let total = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p && p.color === color && p.type !== 'k') {
        total += PIECE_VALUES[p.type];
      }
    }
  }
  return total;
}

function getAttackersOfSquare(
  chess: Chess,
  targetSq: Square,
  attackerColor: Color
): Array<{ square: Square; type: PieceSymbol }> {
  const attackers: Array<{ square: Square; type: PieceSymbol }> = [];
  const board = chess.board();
  const [tf, tr] = sqToCoords(targetSq);

  const getPieceAt = (f: number, r: number) => {
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return board[7 - r][f];
  };

  const pawnDir = attackerColor === 'w' ? -1 : 1;
  for (const df of [-1, 1]) {
    const pf = tf + df;
    const pr = tr + pawnDir;
    const p = getPieceAt(pf, pr);
    if (p && p.color === attackerColor && p.type === 'p') {
      const sq = coordsToSq(pf, pr);
      if (sq) attackers.push({ square: sq, type: 'p' });
    }
  }

  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightDeltas) {
    const nf = tf + df;
    const nr = tr + dr;
    const p = getPieceAt(nf, nr);
    if (p && p.color === attackerColor && p.type === 'n') {
      const sq = coordsToSq(nf, nr);
      if (sq) attackers.push({ square: sq, type: 'n' });
    }
  }

  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const kf = tf + df;
      const kr = tr + dr;
      const p = getPieceAt(kf, kr);
      if (p && p.color === attackerColor && p.type === 'k') {
        const sq = coordsToSq(kf, kr);
        if (sq) attackers.push({ square: sq, type: 'k' });
      }
    }
  }

  const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [df, dr] of orthoDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const p = getPieceAt(f, r);
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) {
          const sq = coordsToSq(f, r);
          if (sq) attackers.push({ square: sq, type: p.type });
        }
        break;
      }
      f += df;
      r += dr;
    }
  }

  const diagDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [df, dr] of diagDirs) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const p = getPieceAt(f, r);
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) {
          const sq = coordsToSq(f, r);
          if (sq) attackers.push({ square: sq, type: p.type });
        }
        break;
      }
      f += df;
      r += dr;
    }
  }

  return attackers;
}

interface HangingPieceInfo {
  square: Square;
  type: PieceSymbol;
  attackerType: PieceSymbol;
  attackerSquare: Square;
}

function findHangingPiece(chess: Chess, color: Color): HangingPieceInfo | null {
  const opponent: Color = color === 'w' ? 'b' : 'w';
  const board = chess.board();
  let worst: HangingPieceInfo | null = null;
  let worstVal = 0;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== color || p.type === 'k') continue;
      const sq = coordsToSq(f, r);
      if (!sq) continue;

      const attackers = getAttackersOfSquare(chess, sq, opponent);
      if (attackers.length === 0) continue;

      const defenders = getAttackersOfSquare(chess, sq, color);
      const lowestAttacker = attackers.reduce((min, a) =>
        PIECE_VALUES[a.type] < PIECE_VALUES[min.type] ? a : min
      );

      const isUndefended = defenders.length === 0;
      const isHigherValueAttacked = PIECE_VALUES[lowestAttacker.type] < PIECE_VALUES[p.type];

      if (isUndefended || isHigherValueAttacked) {
        if (PIECE_VALUES[p.type] > worstVal) {
          worstVal = PIECE_VALUES[p.type];
          worst = {
            square: sq,
            type: p.type,
            attackerType: lowestAttacker.type,
            attackerSquare: lowestAttacker.square,
          };
        }
      }
    }
  }

  return worst;
}

function detectForkFromSquare(
  chess: Chess,
  sq: Square,
  attackerColor: Color
): Array<{ square: Square; type: PieceSymbol }> {
  const opponent: Color = attackerColor === 'w' ? 'b' : 'w';
  const board = chess.board();
  const [sf, sr] = sqToCoords(sq);
  const attacker = board[7 - sr]?.[sf];
  if (!attacker || attacker.color !== attackerColor) return [];

  const targets: Array<{ square: Square; type: PieceSymbol }> = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== opponent) continue;
      const targetSq = coordsToSq(f, r);
      if (!targetSq) continue;
      const attackers = getAttackersOfSquare(chess, targetSq, attackerColor);
      if (attackers.some((a) => a.square === sq)) {
        const defenders = getAttackersOfSquare(chess, targetSq, opponent);
        if (
          p.type === 'k' ||
          PIECE_VALUES[p.type] > PIECE_VALUES[attacker.type] ||
          (PIECE_VALUES[p.type] >= 3 && defenders.length === 0)
        ) {
          targets.push({ square: targetSq, type: p.type });
        }
      }
    }
  }
  return targets.length >= 2 ? targets : [];
}

function detectPinOrSkewer(
  chess: Chess,
  attackerColor: Color
): { kind: 'pin' | 'skewer'; slider: PieceSymbol; front: PieceSymbol; frontSq: Square; back: PieceSymbol; backSq: Square } | null {
  const opponent: Color = attackerColor === 'w' ? 'b' : 'w';
  const board = chess.board();
  const getPieceAt = (f: number, r: number) =>
    f >= 0 && f <= 7 && r >= 0 && r <= 7 ? board[7 - r][f] : null;

  const dirs = [
    { d: [1, 0], types: ['r', 'q'] },
    { d: [-1, 0], types: ['r', 'q'] },
    { d: [0, 1], types: ['r', 'q'] },
    { d: [0, -1], types: ['r', 'q'] },
    { d: [1, 1], types: ['b', 'q'] },
    { d: [1, -1], types: ['b', 'q'] },
    { d: [-1, 1], types: ['b', 'q'] },
    { d: [-1, -1], types: ['b', 'q'] },
  ];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const slider = getPieceAt(f, r);
      if (!slider || slider.color !== attackerColor) continue;
      if (slider.type !== 'b' && slider.type !== 'r' && slider.type !== 'q') continue;

      for (const { d, types } of dirs) {
        if (!types.includes(slider.type)) continue;
        let cf = f + d[0];
        let cr = r + d[1];
        let first: { type: PieceSymbol; sq: Square } | null = null;

        while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
          const p = getPieceAt(cf, cr);
          if (p) {
            const sq = coordsToSq(cf, cr);
            if (!sq) break;
            if (!first) {
              if (p.color === opponent && p.type !== 'k') {
                first = { type: p.type, sq };
              } else {
                break;
              }
            } else {
              if (p.color === opponent) {
                if (PIECE_VALUES[p.type] > PIECE_VALUES[first.type]) {
                  return {
                    kind: 'pin',
                    slider: slider.type,
                    front: first.type,
                    frontSq: first.sq,
                    back: p.type,
                    backSq: sq,
                  };
                }
                if (PIECE_VALUES[first.type] > PIECE_VALUES[p.type] && PIECE_VALUES[first.type] >= 5) {
                  return {
                    kind: 'skewer',
                    slider: slider.type,
                    front: first.type,
                    frontSq: first.sq,
                    back: p.type,
                    backSq: sq,
                  };
                }
              }
              break;
            }
          }
          cf += d[0];
          cr += d[1];
        }
      }
    }
  }
  return null;
}

export interface ClassifyMoveInput {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  bestMoveUci: string;
  bestPv: string[];
  refutationPv: string[];
  secondBestEval?: EvalScore;
  prevMoveClassification?: MoveClassification;
  prevMoveSan?: string;
  prevMoveColor?: Color;
  sanHistoryUpToMove: string[];
  coachElo?: number;
}

export function analyzeAndClassifyMove(input: ClassifyMoveInput): AnalyzedMove {
  const {
    ply,
    moveNumber,
    color,
    san,
    uci,
    from,
    to,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    bestMoveUci,
    bestPv,
    refutationPv,
    secondBestEval,
    prevMoveClassification,
    prevMoveSan,
    prevMoveColor,
    sanHistoryUpToMove,
    coachElo,
  } = input;

  const isBeginnerTier = typeof coachElo === 'number' && coachElo <= 750;

  const opponent: Color = color === 'w' ? 'b' : 'w';
  const chessBefore = new Chess(fenBefore);
  const chessAfter = new Chess(fenAfter);
  const movedPiece = chessAfter.get(to)?.type ?? 'p';

  const winPctBefore = evalToWinPct(evalBefore, color);
  const winPctAfter = evalToWinPct(evalAfter, color);
  const winPctLoss = Math.max(0, winPctBefore - winPctAfter);

  const bestMoveSan = uciToSan(fenBefore, bestMoveUci);
  const refutationSan = refutationPv[0] ? uciToSan(fenAfter, refutationPv[0]) : '';

  const openingMatch = ply <= 14 ? matchOpening(sanHistoryUpToMove) : null;
  const isBookMove =
    openingMatch !== null &&
    openingMatch.plyLength === sanHistoryUpToMove.length &&
    winPctLoss <= 8;

  const matBefore = getMaterialCount(chessBefore, color);
  const matAfter = getMaterialCount(chessAfter, color);
  const hangingAfter = findHangingPiece(chessAfter, color);
  const isSacrifice =
    !chessAfter.isCheckmate() &&
    ((hangingAfter !== null && PIECE_VALUES[hangingAfter.type] >= 3) ||
      matAfter < matBefore) &&
    winPctLoss <= 4 &&
    winPctAfter >= 46 &&
    !(evalBefore.type === 'cp' && (color === 'w' ? evalBefore.value : -evalBefore.value) > 750);

  let isOnlyMove = false;
  if (secondBestEval && winPctLoss <= 3) {
    const secondWinPct = evalToWinPct(secondBestEval, color);
    if (winPctAfter - secondWinPct > 15) {
      isOnlyMove = true;
    }
  }

  const hadMateForMover =
    evalBefore.type === 'mate' &&
    ((color === 'w' && evalBefore.value > 0) || (color === 'b' && evalBefore.value < 0));
  const allowsMateAgainstMover =
    evalAfter.type === 'mate' &&
    ((color === 'w' && evalAfter.value < 0) || (color === 'b' && evalAfter.value > 0));
  const wasAlreadyMated =
    evalBefore.type === 'mate' &&
    ((color === 'w' && evalBefore.value < 0) || (color === 'b' && evalBefore.value > 0));

  const backRank = color === 'w' ? '1' : '8';
  const movedPieceObj = chessBefore.get(from);
  const isHealthyDevelopment =
    !isBookMove &&
    (((movedPiece === 'n' || movedPiece === 'b') && from[1] === backRank && to[1] !== backRank) ||
      (movedPiece === 'p' && ['e4', 'd4', 'e5', 'd5'].includes(to)) ||
      san === 'O-O' ||
      san === 'O-O-O');

  // Detect missed free capture of an undefended opponent piece
  let missedFreeCapture: { square: Square; type: PieceSymbol } | null = null;
  if (winPctLoss > 8) {
    const legalCaptures = chessBefore.moves({ verbose: true }).filter((m) => m.captured);
    for (const cap of legalCaptures) {
      if (cap.to === to) continue;
      const defs = getAttackersOfSquare(chessBefore, cap.to as Square, opponent);
      if (defs.length === 0 && cap.captured && PIECE_VALUES[cap.captured] >= 3) {
        missedFreeCapture = { square: cap.to as Square, type: cap.captured };
        break;
      }
    }
  }

  let classification: MoveClassification;
  if (chessAfter.isCheckmate()) {
    classification = 'best';
  } else if (isBookMove) {
    classification = 'book';
  } else if (isSacrifice) {
    classification = 'brilliant';
  } else if (isOnlyMove) {
    classification = 'great';
  } else if (allowsMateAgainstMover && !wasAlreadyMated) {
    classification = 'blunder';
  } else if (
    isBeginnerTier &&
    isHealthyDevelopment &&
    !hangingAfter &&
    !missedFreeCapture &&
    winPctLoss <= 14
  ) {
    // Beginner-friendly grading tolerance for healthy developing moves
    classification = winPctLoss <= 2 ? 'great' : 'good';
  } else if (winPctLoss > 25) {
    classification = 'blunder';
  } else if (
    (prevMoveClassification === 'mistake' ||
      prevMoveClassification === 'blunder' ||
      prevMoveClassification === 'miss') &&
    winPctLoss >= 12 &&
    uci !== bestMoveUci
  ) {
    classification = 'miss';
  } else if (winPctLoss > 15) {
    classification = 'mistake';
  } else if (winPctLoss > 10) {
    classification = 'inaccuracy';
  } else if (uci === bestMoveUci || winPctLoss <= 2) {
    classification = 'best';
  } else if (winPctLoss <= 5) {
    classification = 'excellent';
  } else {
    classification = 'good';
  }
  void movedPieceObj;

  const motifs: TacticalMotif[] = [];

  if (chessAfter.isCheckmate()) {
    motifs.push('checkmate');
  } else if (isBookMove) {
    motifs.push('book');
  }

  if (isSacrifice) motifs.push('sacrifice');
  if (isOnlyMove) motifs.push('only_move');
  if (hadMateForMover && !allowsMateAgainstMover && winPctLoss > 5) motifs.push('missed_mate');
  if (allowsMateAgainstMover && !wasAlreadyMated) motifs.push('walked_into_mate');

  if (hangingAfter && (classification === 'inaccuracy' || classification === 'mistake' || classification === 'blunder' || classification === 'miss')) {
    motifs.push('hanging_piece');
  }

  const playerFork = detectForkFromSquare(chessAfter, to, color);
  if (playerFork.length >= 2 && winPctLoss <= 5) {
    motifs.push('fork');
  }

  let refutationFork: Array<{ square: Square; type: PieceSymbol }> = [];
  if (refutationPv[0] && refutationPv[0].length >= 4) {
    try {
      const chessRef = new Chess(fenAfter);
      const rFrom = refutationPv[0].slice(0, 2) as Square;
      const rTo = refutationPv[0].slice(2, 4) as Square;
      const rPromo = refutationPv[0][4];
      const rMove = chessRef.move({ from: rFrom, to: rTo, promotion: rPromo });
      if (rMove) {
        refutationFork = detectForkFromSquare(chessRef, rTo, opponent);
        if (refutationFork.length >= 2) {
          motifs.push('fork');
        }
        if (rMove.captured) {
          const capVal = PIECE_VALUES[rMove.captured];
          const movedVal = PIECE_VALUES[rMove.piece];
          if (capVal === 5 && movedVal === 3) {
            motifs.push('lost_exchange');
          } else if (capVal > movedVal || hangingAfter) {
            motifs.push('material_drop');
          }
        }
      }
    } catch {
      // ignore invalid pv
    }
  }

  const playerPin = detectPinOrSkewer(chessAfter, color);
  const opponentPin = detectPinOrSkewer(chessAfter, opponent);
  if (playerPin && winPctLoss <= 5) {
    motifs.push(playerPin.kind);
  } else if (opponentPin && winPctLoss > 10) {
    motifs.push(opponentPin.kind);
  }

  if (!isBookMove && ply <= 16 && winPctLoss > 5) {
    if (movedPiece === 'q' && ply <= 10) {
      motifs.push('early_queen');
    }
    const kingHome = color === 'w' ? 'e1' : 'e8';
    const kingPiece = chessAfter.get(kingHome as Square);
    if (ply >= 12 && kingPiece?.type === 'k' && kingPiece?.color === color) {
      motifs.push('neglected_castling');
    }
  }

  if (motifs.length === 0) {
    motifs.push('solid');
  }

  const explanation = buildCoachingText({
    ply,
    color,
    san,
    from,
    to,
    movedPiece,
    classification,
    motifs,
    bestMoveSan,
    refutationSan,
    hangingAfter,
    missedFreeCapture,
    isBeginnerTier,
    isHealthyDevelopment,
    playerFork,
    refutationFork,
    playerPin,
    opponentPin,
    openingName: openingMatch?.name,
    eco: openingMatch?.eco,
    evalAfter,
  });

  const playerEvalBubble = explanation;
  const opponentContextBubble = buildOpponentContextBubble({
    ply,
    color,
    isBookMove,
    openingLore: openingMatch?.lore,
    openingName: openingMatch?.name,
    prevMoveSan,
    prevMoveColor,
    prevMoveClassification,
    chessBefore,
    hangingBefore: findHangingPiece(chessBefore, color),
    refutationSan,
  });

  return {
    ply,
    moveNumber,
    color,
    san,
    uci,
    from,
    to,
    fenBefore,
    fenAfter,
    evalBefore,
    evalAfter,
    winPctBefore,
    winPctAfter,
    winPctLoss,
    classification,
    bestMoveUci,
    bestMoveSan,
    bestPv,
    refutationPv,
    motifs,
    explanation,
    opponentContextBubble,
    playerEvalBubble,
    openingName: openingMatch?.name,
    eco: openingMatch?.eco,
  };
}

function buildOpponentContextBubble(ctx: {
  ply: number;
  color: Color;
  isBookMove: boolean;
  openingLore?: string;
  openingName?: string;
  prevMoveSan?: string;
  prevMoveColor?: Color;
  prevMoveClassification?: MoveClassification;
  chessBefore: Chess;
  hangingBefore: HangingPieceInfo | null;
  refutationSan: string;
}): string {
  if (ctx.isBookMove && ctx.openingLore) {
    return ctx.openingLore;
  }

  if (ctx.prevMoveSan && ctx.prevMoveColor) {
    const oppLabel = ctx.prevMoveColor === 'w' ? 'White' : 'Black';
    if (ctx.hangingBefore) {
      return `${oppLabel} played ${ctx.prevMoveSan}, putting pressure on your ${PIECE_NAMES[ctx.hangingBefore.type]} on ${ctx.hangingBefore.square}.`;
    }
    if (
      ctx.prevMoveClassification === 'mistake' ||
      ctx.prevMoveClassification === 'blunder'
    ) {
      return `${oppLabel} played ${ctx.prevMoveSan}, which left an opening in their position.`;
    }
    if (ctx.openingName && ctx.ply <= 18) {
      return `In the ${ctx.openingName}, ${oppLabel} responded with ${ctx.prevMoveSan} to develop and contest the center.`;
    }
    return `${oppLabel} played ${ctx.prevMoveSan}, aiming to improve piece coordination and fight for key squares.`;
  }

  if (ctx.openingLore) {
    return ctx.openingLore;
  }

  return 'Opening phase: focus on controlling the center, developing minor pieces, and castling your king safely.';
}

/**
 * Computes visual hint overlays using Stockfish MultiPV (1-3) + chess.js attack maps.
 */
export async function getVisualHintData(fen: string): Promise<VisualHintData> {
  const chess = new Chess(fen);
  const turn = chess.turn();
  const opponent: Color = turn === 'w' ? 'b' : 'w';

  const evalRes = await stockfish.evaluatePosition(fen, 10, 3);
  const amberColor = 'rgba(255, 170, 0, 0.85)';

  const planArrows: VisualHintData['planArrows'] = [];
  const targetSet = new Set<string>();

  for (const line of evalRes.lines.slice(0, 3)) {
    const uci = line.pv[0];
    if (uci && uci.length >= 4) {
      const startSquare = uci.slice(0, 2);
      const endSquare = uci.slice(2, 4);
      if (!planArrows.some((a) => a.startSquare === startSquare && a.endSquare === endSquare)) {
        planArrows.push({ startSquare, endSquare, color: amberColor });
        targetSet.add(endSquare);
      }
    }
  }

  // Detect opponent threats on our pieces
  const threatArrows: VisualHintData['threatArrows'] = [];
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== turn || p.type === 'k') continue;
      const sq = coordsToSq(f, r);
      if (!sq) continue;

      const attackers = getAttackersOfSquare(chess, sq, opponent);
      if (attackers.length === 0) continue;

      const defenders = getAttackersOfSquare(chess, sq, turn);
      const lowestAttacker = attackers.reduce((min, a) =>
        PIECE_VALUES[a.type] < PIECE_VALUES[min.type] ? a : min
      );

      if (defenders.length === 0 || PIECE_VALUES[lowestAttacker.type] < PIECE_VALUES[p.type]) {
        threatArrows.push({
          startSquare: lowestAttacker.square,
          endSquare: sq,
          color: amberColor,
        });
        targetSet.add(sq);
      }
    }
  }

  return {
    threatArrows,
    planArrows,
    targetSquares: Array.from(targetSet),
  };
}

interface PhraseContext {
  ply: number;
  color: Color;
  san: string;
  from: Square;
  to: Square;
  movedPiece: PieceSymbol;
  classification: MoveClassification;
  motifs: TacticalMotif[];
  bestMoveSan: string;
  refutationSan: string;
  hangingAfter: HangingPieceInfo | null;
  missedFreeCapture?: { square: Square; type: PieceSymbol } | null;
  isBeginnerTier?: boolean;
  isHealthyDevelopment?: boolean;
  playerFork: Array<{ square: Square; type: PieceSymbol }>;
  refutationFork: Array<{ square: Square; type: PieceSymbol }>;
  playerPin: ReturnType<typeof detectPinOrSkewer>;
  opponentPin: ReturnType<typeof detectPinOrSkewer>;
  openingName?: string;
  eco?: string;
  evalAfter: EvalScore;
}

function buildCoachingText(ctx: PhraseContext): string {
  const playerLabel = ctx.color === 'w' ? 'White' : 'Black';
  const oppLabel = ctx.color === 'w' ? 'Black' : 'White';
  const pieceName = PIECE_NAMES[ctx.movedPiece];
  const variant = ctx.ply % 3;

  if (ctx.motifs.includes('checkmate')) {
    return `Checkmate! ${ctx.san} delivers the final blow and wins the game.`;
  }

  if (ctx.classification === 'book') {
    if (ctx.openingName) {
      return `Theory move in the ${ctx.openingName}${ctx.eco ? ` (${ctx.eco})` : ''}. Good opening development.`;
    }
    return `Standard opening theory (${ctx.san}), keeping your pieces coordinated.`;
  }

  if (ctx.classification === 'brilliant') {
    const sacrifices = [
      `Brilliant sacrifice! ${ctx.san} leaves material on ${ctx.to} up for grabs, but the resulting attack gives ${playerLabel} a decisive initiative.`,
      `Spectacular find! By playing ${ctx.san}, ${playerLabel} sacrifices material for overwhelming tactical compensation.`,
      `A true brilliancy—${ctx.san} offers a piece that ${oppLabel} cannot safely take without falling behind.`,
    ];
    return sacrifices[variant];
  }

  if (ctx.classification === 'great') {
    return `Great move! ${ctx.san} was the only move in the position to hold the advantage—every alternative drops significant ground.`;
  }

  if (
    ctx.classification === 'blunder' ||
    ctx.classification === 'mistake' ||
    ctx.classification === 'miss' ||
    ctx.classification === 'inaccuracy'
  ) {
    const prefix =
      ctx.classification === 'blunder'
        ? 'Blunder! '
        : ctx.classification === 'mistake'
        ? 'Mistake—'
        : ctx.classification === 'miss'
        ? 'Missed opportunity! '
        : 'Slight inaccuracy—';

    if (ctx.motifs.includes('walked_into_mate')) {
      const mateMoves = Math.abs(ctx.evalAfter.value);
      return `${prefix}moving the ${pieceName} to ${ctx.to} walks into a forced checkmate in ${mateMoves} move${mateMoves === 1 ? '' : 's'}${ctx.refutationSan ? ` starting with ${ctx.refutationSan}` : ''}. ${ctx.bestMoveSan ? `${ctx.bestMoveSan} was needed to defend.` : ''}`;
    }

    if (ctx.motifs.includes('missed_mate')) {
      return `${prefix}${ctx.san} lets a forced checkmate slip away! ${ctx.bestMoveSan} was the winning continuation.`;
    }

    if (ctx.refutationFork.length >= 2 && ctx.refutationSan) {
      const targets = ctx.refutationFork
        .slice(0, 2)
        .map((t) => `${PIECE_NAMES[t.type]} on ${t.square}`)
        .join(' and ');
      return `${prefix}${ctx.san} allows ${oppLabel} to play ${ctx.refutationSan}, forking your ${targets}. ${ctx.bestMoveSan ? `Playing ${ctx.bestMoveSan} instead avoids this tactic.` : ''}`;
    }

    if (ctx.missedFreeCapture) {
      return `You missed a free piece! ${oppLabel}'s ${PIECE_NAMES[ctx.missedFreeCapture.type]} on ${ctx.missedFreeCapture.square} wasn't protected, so you could capture it right away.`;
    }

    if (ctx.hangingAfter) {
      const hungName = PIECE_NAMES[ctx.hangingAfter.type];
      if (ctx.isBeginnerTier) {
        return `Watch out—moving to ${ctx.to} leaves your ${hungName} on ${ctx.hangingAfter.square} unprotected. ${oppLabel} can take it for free${ctx.refutationSan ? ` with ${ctx.refutationSan}` : ''}.`;
      }
      const refText = ctx.refutationSan ? ` ${oppLabel} can punish this with ${ctx.refutationSan}.` : '';
      const bestText = ctx.bestMoveSan && ctx.bestMoveSan !== ctx.san ? ` ${ctx.bestMoveSan} was much safer.` : '';
      if (ctx.hangingAfter.square === ctx.to) {
        return `${prefix}moving your ${pieceName} to ${ctx.to} puts it in danger—it can be captured by ${oppLabel}'s ${PIECE_NAMES[ctx.hangingAfter.attackerType]}.${refText}${bestText}`;
      }
      return `${prefix}${ctx.san} leaves your ${hungName} on ${ctx.hangingAfter.square} undefended.${refText}${bestText}`;
    }

    if (ctx.motifs.includes('lost_exchange')) {
      return `${prefix}${ctx.san} loses the exchange${ctx.refutationSan ? ` after ${ctx.refutationSan}` : ''}. ${ctx.bestMoveSan ? `${ctx.bestMoveSan} kept the balance.` : ''}`;
    }

    if (ctx.opponentPin) {
      return `${prefix}${ctx.san} runs into a ${ctx.opponentPin.kind} along the line from ${oppLabel}'s ${PIECE_NAMES[ctx.opponentPin.slider]} on your ${PIECE_NAMES[ctx.opponentPin.front]} (${ctx.opponentPin.frontSq}). ${ctx.bestMoveSan ? `Consider ${ctx.bestMoveSan} instead.` : ''}`;
    }

    if (ctx.motifs.includes('early_queen')) {
      if (ctx.isBeginnerTier) {
        return `Careful bringing your Queen out so early. ${oppLabel} can develop a Knight and chase your Queen around the board.`;
      }
      return `${prefix}bringing the Queen out early to ${ctx.to} wastes tempo and makes it a target. ${ctx.bestMoveSan ? `Developing with ${ctx.bestMoveSan} was stronger.` : ''}`;
    }

    if (ctx.motifs.includes('neglected_castling')) {
      return `${prefix}your King is still uncastled in the center. ${ctx.bestMoveSan ? `${ctx.bestMoveSan} was better to consolidate your position.` : ''}`;
    }

    if (ctx.classification === 'miss') {
      return `${prefix}${oppLabel} gave you a tactical opening, and ${ctx.bestMoveSan} would have seized a clear advantage.`;
    }

    const genericBad = [
      `${prefix}${ctx.san} concedes the initiative${ctx.refutationSan ? ` after ${ctx.refutationSan}` : ''}. ${ctx.bestMoveSan ? `${ctx.bestMoveSan} was the stronger continuation.` : ''}`,
      `${prefix}this weakens ${playerLabel}'s coordination. ${ctx.bestMoveSan ? `Playing ${ctx.bestMoveSan} keeps the position on track.` : ''}`,
      `${prefix}${ctx.san} drops key control on the board. ${ctx.bestMoveSan ? `${ctx.bestMoveSan} was the engine's top choice.` : ''}`,
    ];
    return genericBad[variant];
  }

  if (ctx.playerFork.length >= 2) {
    const targets = ctx.playerFork
      .slice(0, 2)
      .map((t) => `${PIECE_NAMES[t.type]} on ${t.square}`)
      .join(' and ');
    return `Sharp tactic! ${ctx.san} forks ${oppLabel}'s ${targets}, creating immediate pressure.`;
  }

  if (ctx.playerPin) {
    return `Nice ${ctx.playerPin.kind}! ${ctx.san} ties down ${oppLabel}'s ${PIECE_NAMES[ctx.playerPin.front]} on ${ctx.playerPin.frontSq}.`;
  }

  if (ctx.isBeginnerTier && ctx.isHealthyDevelopment) {
    return `Nice! Bringing your ${pieceName} to ${ctx.to} controls the center and gets you one step closer to castling.`;
  }

  if (ctx.classification === 'best') {
    const bestPhrases = [
      `Top engine move! ${ctx.san} keeps maximum pressure and coordinates your pieces cleanly.`,
      `Exact play—${ctx.san} is the strongest continuation in this position.`,
      `Well spotted! ${ctx.san} maintains ${playerLabel}'s best practical and objective chances.`,
    ];
    return bestPhrases[variant];
  }

  if (ctx.classification === 'excellent') {
    return `Very strong move. ${ctx.san} is nearly identical in strength to ${ctx.bestMoveSan}.`;
  }

  return `Solid move (${ctx.san}), keeping a playable and balanced position.`;
}

function accuracyFromAvgLoss(avgWinLoss: number): number {
  const acc = 103.1668 * Math.exp(-0.04354 * avgWinLoss) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(acc * 10) / 10));
}

function letterGrade(acc: number): string {
  if (acc >= 94) return 'A+';
  if (acc >= 88) return 'A';
  if (acc >= 82) return 'B+';
  if (acc >= 75) return 'B';
  if (acc >= 68) return 'C+';
  if (acc >= 58) return 'C';
  if (acc >= 45) return 'D';
  return 'F';
}

function computePhaseGrade(moves: AnalyzedMove[]): PhaseGrade {
  if (moves.length === 0) {
    return { accuracy: 100, grade: '—', movesCount: 0 };
  }
  const avgLoss = moves.reduce((sum, m) => sum + m.winPctLoss, 0) / moves.length;
  const accuracy = accuracyFromAvgLoss(avgLoss);
  return {
    accuracy,
    grade: letterGrade(accuracy),
    movesCount: moves.length,
  };
}

export function computeGameReviewStats(moves: AnalyzedMove[]): GameReviewStats {
  const emptyCounts = (): Record<MoveClassification, number> => ({
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  });

  const counts = {
    w: emptyCounts(),
    b: emptyCounts(),
  };

  const wMoves: AnalyzedMove[] = [];
  const bMoves: AnalyzedMove[] = [];

  for (const m of moves) {
    counts[m.color][m.classification]++;
    if (m.color === 'w') wMoves.push(m);
    else bMoves.push(m);
  }

  const wAvgLoss = wMoves.length > 0 ? wMoves.reduce((s, m) => s + m.winPctLoss, 0) / wMoves.length : 0;
  const bAvgLoss = bMoves.length > 0 ? bMoves.reduce((s, m) => s + m.winPctLoss, 0) / bMoves.length : 0;

  const whiteAccuracy = accuracyFromAvgLoss(wAvgLoss);
  const blackAccuracy = accuracyFromAvgLoss(bAvgLoss);

  const estimateElo = (acc: number) => Math.round((400 + (acc / 100) * 2150) / 25) * 25;

  const splitPhases = (playerMoves: AnalyzedMove[]) => {
    const opening: AnalyzedMove[] = [];
    const middlegame: AnalyzedMove[] = [];
    const endgame: AnalyzedMove[] = [];

    for (const m of playerMoves) {
      if (m.ply <= 20) {
        opening.push(m);
      } else {
        const chess = new Chess(m.fenBefore);
        const nonKingPieces = chess
          .board()
          .flat()
          .filter((p) => p && p.type !== 'k' && p.type !== 'p').length;
        if (nonKingPieces <= 6 || m.ply > 64) {
          endgame.push(m);
        } else {
          middlegame.push(m);
        }
      }
    }

    return {
      opening: computePhaseGrade(opening),
      middlegame: computePhaseGrade(middlegame),
      endgame: computePhaseGrade(endgame),
    };
  };

  return {
    whiteAccuracy,
    blackAccuracy,
    whiteEstimatedElo: estimateElo(whiteAccuracy),
    blackEstimatedElo: estimateElo(blackAccuracy),
    whitePhases: splitPhases(wMoves),
    blackPhases: splitPhases(bMoves),
    counts,
  };
}
