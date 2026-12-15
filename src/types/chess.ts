export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export interface EvalScore {
  type: 'cp' | 'mate';
  /** Always from White's perspective: positive = White advantage, negative = Black advantage */
  value: number;
}

export type TacticalMotif =
  | 'hanging_piece'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'missed_mate'
  | 'walked_into_mate'
  | 'lost_exchange'
  | 'material_drop'
  | 'sacrifice'
  | 'only_move'
  | 'early_queen'
  | 'neglected_castling'
  | 'undeveloped_pieces'
  | 'center_control'
  | 'book'
  | 'solid'
  | 'checkmate';

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  /** Win% from the moving player's perspective (0–100) */
  winPctBefore: number;
  /** Win% from the moving player's perspective (0–100) */
  winPctAfter: number;
  winPctLoss: number;
  classification: MoveClassification;
  bestMoveUci: string;
  bestMoveSan: string;
  /** Engine PV from fenBefore (best line the player could have played) */
  bestPv: string[];
  /** Engine refutation/continuation PV from fenAfter (what opponent plays next) */
  refutationPv: string[];
  motifs: TacticalMotif[];
  explanation: string;
  opponentContextBubble: string;
  playerEvalBubble: string;
  openingName?: string;
  eco?: string;
}

export interface VisualHintData {
  threatArrows: Array<{ startSquare: string; endSquare: string; color: string }>;
  planArrows: Array<{ startSquare: string; endSquare: string; color: string }>;
  targetSquares: string[];
}

export interface BotProfile {
  id: string;
  name: string;
  elo: number;
  title: string;
  description: string;
  accentColor: string;
  isCoach?: boolean;
  depth: number;
  /** Probability [0..1] of picking a suboptimal move for lower-rated bots */
  noiseChance: number;
}

export interface PhaseGrade {
  accuracy: number;
  grade: string;
  movesCount: number;
}

export interface GameReviewStats {
  whiteAccuracy: number;
  blackAccuracy: number;
  whiteEstimatedElo: number;
  blackEstimatedElo: number;
  whitePhases: {
    opening: PhaseGrade;
    middlegame: PhaseGrade;
    endgame: PhaseGrade;
  };
  blackPhases: {
    opening: PhaseGrade;
    middlegame: PhaseGrade;
    endgame: PhaseGrade;
  };
  counts: {
    w: Record<MoveClassification, number>;
    b: Record<MoveClassification, number>;
  };
}

export interface MistakeDrillItem {
  id: string;
  createdAt: number;
  fen: string;
  playerColor: 'w' | 'b';
  playedSan: string;
  playedUci: string;
  bestMoveUci: string;
  bestMoveSan: string;
  classification: MoveClassification;
  explanation: string;
  openingName?: string;
  solvedCount: number;
  attempts: number;
}

export interface SavedGameRecord {
  id: string;
  date: number;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  timeControl?: 'rapid' | 'blitz' | 'bullet';
  movesCount?: number;
  userOutcome?: 'win' | 'loss' | 'draw';
  result: string;
  pgn: string;
  whiteAccuracy: number;
  blackAccuracy: number;
  openingName?: string;
}

export type StatCategoryKey = 'blitz' | 'puzzles' | 'rapid' | 'bullet';

export interface StatCategoryData {
  key: StatCategoryKey;
  label: string;
  rating: number;
  last30Days: number;
  highest: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  sparkline: number[];
}

export interface UserStatsProfile {
  username: string;
  totalGames: number;
  totalPuzzles: number;
  totalLessons: number;
  categories: Record<StatCategoryKey, StatCategoryData>;
}
