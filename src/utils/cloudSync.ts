import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type {
  MistakeDrillItem,
  SavedGameRecord,
  UserStatsProfile,
} from '../types/chess';

export async function getCurrentUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function signInWithPassword(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUpWithPassword(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data.user;
}

export async function sendMagicLink(email: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw error;
}

export async function signOutUser() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function syncProfileToCloud(
  userId: string,
  stats: UserStatsProfile,
  selectedCoachId = 'coach-david'
): Promise<void> {
  if (!supabase) return;
  await supabase.from('profiles').upsert({
    user_id: userId,
    username: stats.username,
    selected_coach_id: selectedCoachId,
    ratings_json: stats,
    updated_at: new Date().toISOString(),
  });
}

export async function syncGameToCloud(
  userId: string,
  game: SavedGameRecord
): Promise<void> {
  if (!supabase) return;
  await supabase.from('games').upsert({
    id: game.id,
    user_id: userId,
    pgn: game.pgn,
    white_name: game.whiteName,
    black_name: game.blackName,
    result: game.result,
    white_accuracy: game.whiteAccuracy,
    black_accuracy: game.blackAccuracy,
    move_count: game.movesCount ?? 0,
    opening_name: game.openingName ?? null,
    played_at: new Date(game.date).toISOString(),
  });
}

export async function syncDrillToCloud(
  userId: string,
  drill: MistakeDrillItem,
  collectionName = 'My Mistakes',
  itemType: 'mistake' | 'variation' | 'opening' = 'mistake'
): Promise<void> {
  if (!supabase) return;
  await supabase.from('collections_and_drills').upsert({
    id: drill.id,
    user_id: userId,
    collection_name: collectionName,
    item_type: itemType,
    fen: drill.fen,
    target_move: drill.bestMoveSan || drill.bestMoveUci,
    coach_note: drill.explanation,
    created_at: new Date(drill.createdAt).toISOString(),
  });
}

export async function deleteDrillFromCloud(userId: string, id: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('collections_and_drills')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
}

export async function pullCloudData(userId: string): Promise<{
  stats: UserStatsProfile | null;
  games: SavedGameRecord[];
  drills: MistakeDrillItem[];
}> {
  if (!supabase) {
    return { stats: null, games: [], drills: [] };
  }

  const [profileRes, gamesRes, drillsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase
      .from('games')
      .select('*')
      .eq('user_id', userId)
      .order('played_at', { ascending: false })
      .limit(30),
    supabase
      .from('collections_and_drills')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  const stats =
    profileRes.data?.ratings_json &&
    typeof profileRes.data.ratings_json === 'object' &&
    'categories' in profileRes.data.ratings_json
      ? (profileRes.data.ratings_json as UserStatsProfile)
      : null;

  const games: SavedGameRecord[] = (gamesRes.data ?? []).map((row) => ({
    id: row.id,
    date: new Date(row.played_at).getTime(),
    whiteName: row.white_name,
    blackName: row.black_name,
    result: row.result,
    pgn: row.pgn,
    whiteAccuracy: row.white_accuracy,
    blackAccuracy: row.black_accuracy,
    movesCount: row.move_count,
    openingName: row.opening_name ?? undefined,
  }));

  const drills: MistakeDrillItem[] = (drillsRes.data ?? []).map((row) => ({
    id: row.id,
    createdAt: new Date(row.created_at).getTime(),
    fen: row.fen,
    playerColor: row.fen.split(' ')[1] === 'b' ? 'b' : 'w',
    playedSan: '?',
    playedUci: '',
    bestMoveUci: row.target_move,
    bestMoveSan: row.target_move,
    classification: 'mistake',
    explanation: row.coach_note,
    solvedCount: 0,
    attempts: 0,
  }));

  return { stats, games, drills };
}
