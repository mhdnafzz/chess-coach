import { SAMPLE_PGNS } from '../data/samplePgns';
import type { MistakeDrillItem, SavedGameRecord, UserStatsProfile } from '../types/chess';

const DRILLS_KEY = 'gm_coach_mistake_drills_v1';
const GAMES_KEY = 'gm_coach_saved_games_v1';
const LESSONS_KEY = 'gm_coach_completed_lessons_v1';
const PLAYER_ELO_KEY = 'gm_coach_player_elo_v1';
const STATS_KEY = 'gm_coach_user_stats_v1';
const THEME_KEY = 'gm_coach_light_ui_v1';

const SEEDED_GAMES: SavedGameRecord[] = [
  {
    id: 'seed-1',
    date: new Date('2026-12-15T09:30:00Z').getTime(),
    whiteName: 'muhnafZ',
    blackName: 'Coach David',
    whiteRating: 1120,
    blackRating: 750,
    timeControl: 'rapid',
    movesCount: 33,
    userOutcome: 'win',
    result: '1-0',
    pgn: SAMPLE_PGNS[0].pgn,
    whiteAccuracy: 87.4,
    blackAccuracy: 64.2,
    openingName: 'Italian Game',
  },
  {
    id: 'seed-2',
    date: new Date('2026-12-13T18:10:00Z').getTime(),
    whiteName: 'muhnafZ',
    blackName: 'Coach Maya',
    whiteRating: 1105,
    blackRating: 1200,
    timeControl: 'blitz',
    movesCount: 17,
    userOutcome: 'win',
    result: '1-0',
    pgn: SAMPLE_PGNS[1].pgn,
    whiteAccuracy: 94.4,
    blackAccuracy: 71.8,
    openingName: 'Philidor Defense',
  },
  {
    id: 'seed-3',
    date: new Date('2026-12-11T14:20:00Z').getTime(),
    whiteName: 'Coach Elena',
    blackName: 'muhnafZ',
    whiteRating: 1600,
    blackRating: 1112,
    timeControl: 'blitz',
    movesCount: 36,
    userOutcome: 'loss',
    result: '1-0',
    pgn: SAMPLE_PGNS[2].pgn,
    whiteAccuracy: 91.2,
    blackAccuracy: 76.5,
    openingName: "Queen's Gambit Declined",
  },
  {
    id: 'seed-4',
    date: new Date('2026-12-09T20:45:00Z').getTime(),
    whiteName: 'muhnafZ',
    blackName: 'Coach Viktor',
    whiteRating: 1098,
    blackRating: 2000,
    timeControl: 'bullet',
    movesCount: 21,
    userOutcome: 'draw',
    result: '1/2-1/2',
    pgn: SAMPLE_PGNS[0].pgn,
    whiteAccuracy: 82.1,
    blackAccuracy: 83.4,
    openingName: 'Italian Game',
  },
];

const DEFAULT_STATS: UserStatsProfile = {
  username: 'muhnafZ',
  totalGames: 1920,
  totalPuzzles: 678,
  totalLessons: 98,
  categories: {
    blitz: {
      key: 'blitz',
      label: 'Blitz',
      rating: 978,
      last30Days: 60,
      highest: 978,
      games: 76,
      wins: 38,
      losses: 37,
      draws: 1,
      sparkline: [892, 905, 898, 918, 924, 915, 932, 945, 940, 956, 964, 978],
    },
    puzzles: {
      key: 'puzzles',
      label: 'Puzzles',
      rating: 1924,
      last30Days: 42,
      highest: 1950,
      games: 678,
      wins: 482,
      losses: 196,
      draws: 0,
      sparkline: [1810, 1835, 1825, 1860, 1875, 1890, 1882, 1904, 1912, 1924],
    },
    rapid: {
      key: 'rapid',
      label: 'Rapid',
      rating: 1342,
      last30Days: 18,
      highest: 1365,
      games: 142,
      wins: 78,
      losses: 54,
      draws: 10,
      sparkline: [1280, 1295, 1290, 1308, 1315, 1322, 1318, 1330, 1338, 1342],
    },
    bullet: {
      key: 'bullet',
      label: 'Bullet',
      rating: 767,
      last30Days: 24,
      highest: 810,
      games: 215,
      wins: 104,
      losses: 102,
      draws: 9,
      sparkline: [790, 782, 775, 760, 768, 755, 762, 770, 765, 767],
    },
  },
};

export function loadMistakeDrills(): MistakeDrillItem[] {
  try {
    const raw = localStorage.getItem(DRILLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveMistakeDrills(drills: MistakeDrillItem[]): void {
  try {
    localStorage.setItem(DRILLS_KEY, JSON.stringify(drills.slice(0, 100)));
  } catch {
    // ignore quota errors
  }
}

export function loadSavedGames(): SavedGameRecord[] {
  try {
    const raw = localStorage.getItem(GAMES_KEY);
    if (!raw) {
      localStorage.setItem(GAMES_KEY, JSON.stringify(SEEDED_GAMES));
      return SEEDED_GAMES;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SEEDED_GAMES;
    }
    return parsed;
  } catch {
    return SEEDED_GAMES;
  }
}

export function saveGameHistory(games: SavedGameRecord[]): void {
  try {
    localStorage.setItem(GAMES_KEY, JSON.stringify(games.slice(0, 30)));
  } catch {
    // ignore quota errors
  }
}

export function loadUserStats(): UserStatsProfile {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) {
      localStorage.setItem(STATS_KEY, JSON.stringify(DEFAULT_STATS));
      return DEFAULT_STATS;
    }
    return JSON.parse(raw) as UserStatsProfile;
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveUserStats(stats: UserStatsProfile): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function loadCompletedLessons(): string[] {
  try {
    const raw = localStorage.getItem(LESSONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCompletedLessons(ids: string[]): void {
  try {
    localStorage.setItem(LESSONS_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export function loadPlayerElo(): number {
  try {
    const raw = localStorage.getItem(PLAYER_ELO_KEY);
    const val = raw ? parseInt(raw, 10) : 1050;
    return Number.isFinite(val) ? val : 1050;
  } catch {
    return 1050;
  }
}

export function savePlayerElo(elo: number): void {
  try {
    localStorage.setItem(PLAYER_ELO_KEY, String(Math.max(400, Math.min(2600, Math.round(elo)))));
  } catch {
    // ignore
  }
}

export function loadLightUi(): boolean {
  try {
    return localStorage.getItem(THEME_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveLightUi(light: boolean): void {
  try {
    localStorage.setItem(THEME_KEY, String(light));
  } catch {
    // ignore
  }
}

export interface BackupPayload {
  version: 1;
  exportedAt: number;
  drills: MistakeDrillItem[];
  games: SavedGameRecord[];
  completedLessons: string[];
  playerElo: number;
  stats: UserStatsProfile;
  lightUi: boolean;
}

export function exportBackupJson(): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: Date.now(),
    drills: loadMistakeDrills(),
    games: loadSavedGames(),
    completedLessons: loadCompletedLessons(),
    playerElo: loadPlayerElo(),
    stats: loadUserStats(),
    lightUi: loadLightUi(),
  };
  return JSON.stringify(payload, null, 2);
}

export function importBackupJson(jsonText: string): BackupPayload {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  if (Array.isArray(parsed.drills)) saveMistakeDrills(parsed.drills);
  if (Array.isArray(parsed.games)) saveGameHistory(parsed.games);
  if (Array.isArray(parsed.completedLessons)) saveCompletedLessons(parsed.completedLessons);
  if (typeof parsed.playerElo === 'number') savePlayerElo(parsed.playerElo);
  if (parsed.stats && typeof parsed.stats === 'object') saveUserStats(parsed.stats);
  if (typeof parsed.lightUi === 'boolean') saveLightUi(parsed.lightUi);

  return {
    version: 1,
    exportedAt: parsed.exportedAt ?? Date.now(),
    drills: loadMistakeDrills(),
    games: loadSavedGames(),
    completedLessons: loadCompletedLessons(),
    playerElo: loadPlayerElo(),
    stats: loadUserStats(),
    lightUi: loadLightUi(),
  };
}
