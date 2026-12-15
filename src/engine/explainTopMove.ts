import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { EvalScore } from '../types/chess';
import { evalToWinPct } from './coachEngine';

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

const PIECE_SYMBOLS: Record<PieceSymbol, string> = {
  p: '',
  n: '♘',
  b: '♗',
  r: '♖',
  q: '♕',
  k: '♔',
};

const CENTER_SQUARES = new Set(['e4', 'd4', 'e5', 'd5']);

export interface TopMoveExplanation {
  bestMoveSan: string;
  pieceIcon: string;
  edgeText: string;
  reasoning: string;
  targetSquares: string[];
}

function getAttackers(chess: Chess, sq: Square, byColor: Color): Square[] {
  const res: Square[] = [];
  const temp = new Chess(chess.fen());
  // Use chess.js moves by temporarily switching turn if needed, or simple board check:
  // chess.js v1.4 has `isAttacked(square, color)`! Let's also check all squares via pseudo-legal or board scan.
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const board = temp.board();
  const tf = files.indexOf(sq[0]);
  const tr = parseInt(sq[1], 10) - 1;

  const at = (f: number, r: number) =>
    f >= 0 && f <= 7 && r >= 0 && r <= 7 ? board[7 - r][f] : null;

  // Pawns
  const pawnDir = byColor === 'w' ? -1 : 1;
  for (const df of [-1, 1]) {
    const p = at(tf + df, tr + pawnDir);
    if (p && p.color === byColor && p.type === 'p') {
      res.push(`${files[tf + df]}${tr + pawnDir + 1}` as Square);
    }
  }

  // Knights
  for (const [df, dr] of [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ]) {
    const p = at(tf + df, tr + dr);
    if (p && p.color === byColor && p.type === 'n') {
      res.push(`${files[tf + df]}${tr + dr + 1}` as Square);
    }
  }

  // King
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const p = at(tf + df, tr + dr);
      if (p && p.color === byColor && p.type === 'k') {
        res.push(`${files[tf + df]}${tr + dr + 1}` as Square);
      }
    }
  }

  // Orthogonal
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const p = at(f, r);
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          res.push(`${files[f]}${r + 1}` as Square);
        }
        break;
      }
      f += df;
      r += dr;
    }
  }

  // Diagonal
  for (const [df, dr] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let f = tf + df;
    let r = tr + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const p = at(f, r);
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          res.push(`${files[f]}${r + 1}` as Square);
        }
        break;
      }
      f += df;
      r += dr;
    }
  }

  return res;
}

function findAttackedFriendlyPieces(chess: Chess, color: Color): Array<{ sq: Square; type: PieceSymbol }> {
  const opp: Color = color === 'w' ? 'b' : 'w';
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const board = chess.board();
  const list: Array<{ sq: Square; type: PieceSymbol }> = [];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[7 - r][f];
      if (!p || p.color !== color || p.type === 'k') continue;
      const sq = `${files[f]}${r + 1}` as Square;
      const attackers = getAttackers(chess, sq, opp);
      if (attackers.length === 0) continue;
      const defenders = getAttackers(chess, sq, color);
      const lowestAtt = attackers.reduce((min, s) => {
        const pt = chess.get(s)?.type ?? 'q';
        return PIECE_VALUES[pt] < PIECE_VALUES[min] ? pt : min;
      }, 'q' as PieceSymbol);
      if (defenders.length === 0 || PIECE_VALUES[lowestAtt] < PIECE_VALUES[p.type]) {
        list.push({ sq, type: p.type });
      }
    }
  }
  return list;
}

export function explainTopMove(params: {
  fenBefore: string;
  playerMoveUci: string;
  playerMoveSan: string;
  bestMoveUci: string;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
}): TopMoveExplanation | null {
  const {
    fenBefore,
    playerMoveUci,
    playerMoveSan,
    bestMoveUci,
    evalBefore,
    evalAfter,
  } = params;

  if (!bestMoveUci || bestMoveUci.length < 4) return null;

  const chessBefore = new Chess(fenBefore);
  const color = chessBefore.turn();
  const opp: Color = color === 'w' ? 'b' : 'w';

  const chessPlayer = new Chess(fenBefore);
  let pMove;
  try {
    pMove = chessPlayer.move({
      from: playerMoveUci.slice(0, 2),
      to: playerMoveUci.slice(2, 4),
      promotion: playerMoveUci[4],
    });
  } catch {
    return null;
  }

  const chessBest = new Chess(fenBefore);
  let bMove;
  try {
    bMove = chessBest.move({
      from: bestMoveUci.slice(0, 2),
      to: bestMoveUci.slice(2, 4),
      promotion: bestMoveUci[4],
    });
  } catch {
    return null;
  }

  if (!pMove || !bMove) return null;

  const targetSquares = new Set<string>();
  const playerIssues: string[] = [];
  const bestReasons: string[] = [];

  // 1. Did playerMove walk into an attack or leave a piece hanging?
  const pLandingAttackers = getAttackers(chessPlayer, pMove.to as Square, opp);
  const pLandingDefenders = getAttackers(chessPlayer, pMove.to as Square, color);
  if (pLandingAttackers.length > 0) {
    const lowestAttType = pLandingAttackers.reduce((min, s) => {
      const t = chessPlayer.get(s)?.type ?? 'q';
      return PIECE_VALUES[t] < PIECE_VALUES[min] ? t : min;
    }, 'q' as PieceSymbol);

    if (
      pLandingDefenders.length === 0 ||
      PIECE_VALUES[lowestAttType] < PIECE_VALUES[pMove.piece]
    ) {
      playerIssues.push(
        `puts your ${PIECE_NAMES[pMove.piece]} on ${pMove.to} in danger from ${PIECE_NAMES[lowestAttType]}`
      );
      targetSquares.add(pMove.to);
    }
  }

  const hangingAfterPlayer = findAttackedFriendlyPieces(chessPlayer, color);
  if (hangingAfterPlayer.length > 0 && playerIssues.length === 0) {
    const h = hangingAfterPlayer[0];
    playerIssues.push(`leaves your ${PIECE_NAMES[h.type]} on ${h.sq} unprotected`);
    targetSquares.add(h.sq);
  }

  // 2. Concrete reasons why engineTopMove is better:
  // A. Captures free material
  if (bMove.captured) {
    const capName = PIECE_NAMES[bMove.captured];
    const defendersBefore = getAttackers(chessBefore, bMove.to as Square, opp);
    if (defendersBefore.length === 0) {
      bestReasons.push(`captures an undefended ${capName} on ${bMove.to}`);
    } else if (PIECE_VALUES[bMove.captured] > PIECE_VALUES[bMove.piece]) {
      bestReasons.push(`wins a higher-value ${capName} on ${bMove.to}`);
    } else {
      bestReasons.push(`wins material on ${bMove.to}`);
    }
    targetSquares.add(bMove.to);
  }

  // B. Saves a threatened piece
  const threatenedBefore = findAttackedFriendlyPieces(chessBefore, color);
  const threatenedAfterBest = findAttackedFriendlyPieces(chessBest, color);
  if (threatenedBefore.length > 0 && threatenedAfterBest.length < threatenedBefore.length) {
    const saved = threatenedBefore[0];
    bestReasons.push(`rescues your threatened ${PIECE_NAMES[saved.type]} on ${saved.sq}`);
    targetSquares.add(saved.sq);
  }

  // C. Castling / King safety
  if (bMove.san === 'O-O' || bMove.san === 'O-O-O') {
    bestReasons.push('castles your King to safety and activates your Rook');
  }

  // D. Develops & controls the center
  const backRank = color === 'w' ? '1' : '8';
  if (
    (bMove.piece === 'n' || bMove.piece === 'b') &&
    bMove.from[1] === backRank &&
    bMove.to[1] !== backRank
  ) {
    bestReasons.push(`develops your ${PIECE_NAMES[bMove.piece]} toward the center`);
  } else if (CENTER_SQUARES.has(bMove.to)) {
    bestReasons.push(`claims central control on ${bMove.to}`);
  }

  // E. Creates a direct threat (check or attacks undefended enemy piece)
  if (chessBest.inCheck()) {
    bestReasons.push('puts the enemy King in check');
  } else {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const boardBest = chessBest.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const ep = boardBest[7 - r][f];
        if (!ep || ep.color !== opp || ep.type === 'k') continue;
        const esq = `${files[f]}${r + 1}` as Square;
        const atts = getAttackers(chessBest, esq, color);
        if (atts.includes(bMove.to as Square)) {
          const defs = getAttackers(chessBest, esq, opp);
          if (defs.length === 0 || PIECE_VALUES[ep.type] > PIECE_VALUES[bMove.piece]) {
            bestReasons.push(`attacks Black’s undefended ${PIECE_NAMES[ep.type]} on ${esq}`.replace("Black’s", color === 'w' ? "Black's" : "White's"));
            targetSquares.add(esq);
            break;
          }
        }
      }
      if (bestReasons.length >= 3) break;
    }
  }

  if (bestReasons.length === 0) {
    bestReasons.push('improves piece coordination and keeps your position solid');
  }

  const winBefore = evalToWinPct(evalBefore, color);
  const winAfter = evalToWinPct(evalAfter, color);
  const winDiff = Math.max(0, winBefore - winAfter);
  const edgePawns = (winDiff / 20).toFixed(1);
  const edgeText = winDiff > 1 ? `+${edgePawns}` : '+0.2';

  const part1 =
    playerIssues.length > 0
      ? `You played ${playerMoveSan}, which ${playerIssues[0]}. `
      : `You played ${playerMoveSan}. `;

  const joinedReasons =
    bestReasons.length === 1
      ? bestReasons[0]
      : `${bestReasons.slice(0, -1).join(', ')}, and ${bestReasons[bestReasons.length - 1]}`;

  const reasoning = `${part1}The engine's top option ${bMove.san} is better because it ${joinedReasons}.`;

  return {
    bestMoveSan: bMove.san,
    pieceIcon: PIECE_SYMBOLS[bMove.piece] || '',
    edgeText,
    reasoning,
    targetSquares: Array.from(targetSquares),
  };
}
