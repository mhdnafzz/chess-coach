import React from 'react';
import { Award, Star, Zap } from 'lucide-react';
import type { AnalyzedMove, GameReviewStats } from '../types/chess';
import { ReviewMode } from './ReviewMode';
import type { MistakeDrillItem, SavedGameRecord } from '../types/chess';

interface GameReviewViewProps {
  initialPgn?: string | null;
  initialWhite?: string;
  initialBlack?: string;
  onSaveMistakes: (items: MistakeDrillItem[]) => void;
  onSaveGame: (record: SavedGameRecord) => void;
  savedGames: SavedGameRecord[];
  onNewGame?: () => void;
  onPlayFromFen?: (fen: string) => void;
}

export const GameReviewView: React.FC<GameReviewViewProps> = (props) => {
  return <ReviewMode {...props} />;
};

/**
 * Helper to compute deterministic skill flags (e.g. "+1 Tactical Skill", "★ Opening Master")
 */
export function computeSkillFlags(
  stats: GameReviewStats,
  moves: AnalyzedMove[]
): string[] {
  const flags: string[] = [];
  if (stats.whitePhases.opening.accuracy >= 88 || stats.blackPhases.opening.accuracy >= 88) {
    flags.push('★ Opening Master');
  }
  const hasBrilliantOrGreat = moves.some(
    (m) => m.classification === 'brilliant' || m.classification === 'great'
  );
  if (hasBrilliantOrGreat) {
    flags.push('+1 Tactical Skill');
  }
  if (stats.whitePhases.endgame.accuracy >= 85 && stats.whitePhases.endgame.movesCount >= 4) {
    flags.push('♔ Endgame Precision');
  }
  if (flags.length === 0) {
    flags.push('✓ Solid Technique');
  }
  return flags;
}

export const SkillFlagsRow: React.FC<{ flags: string[] }> = ({ flags }) => (
  <div className="flex flex-wrap gap-1.5">
    {flags.map((f) => (
      <span
        key={f}
        className="inline-flex items-center gap-1 rounded-full border border-[#81b64c]/40 bg-[#81b64c]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#a7dc72]"
      >
        {f.includes('Tactical') ? (
          <Zap className="h-3 w-3" />
        ) : f.includes('Opening') ? (
          <Star className="h-3 w-3" />
        ) : (
          <Award className="h-3 w-3" />
        )}
        {f}
      </span>
    ))}
  </div>
);
