import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BarChart3,
  Cpu,
  Crown,
  GraduationCap,
  Home,
  LayoutGrid,
  Microscope,
  Swords,
  Target,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { HomeDashboard, type NavTarget } from './components/HomeDashboard';
import { LESSONS, type LessonNode } from './data/lessons';
import { supabase } from './lib/supabase';
import type {
  MistakeDrillItem,
  SavedGameRecord,
  UserStatsProfile,
} from './types/chess';
import {
  deleteDrillFromCloud,
  pullCloudData,
  syncDrillToCloud,
  syncGameToCloud,
  syncProfileToCloud,
} from './utils/cloudSync';
import {
  loadCompletedLessons,
  loadLightUi,
  loadMistakeDrills,
  loadPlayerElo,
  loadSavedGames,
  loadUserStats,
  saveCompletedLessons,
  saveGameHistory,
  saveLightUi,
  saveMistakeDrills,
  savePlayerElo,
  saveUserStats,
  type BackupPayload,
} from './utils/storage';

// Lazy-load heavy views (chess.js, react-chessboard, recharts, Stockfish worker)
// so the Home Dashboard boots fast (<500 KB)
const PlayCoachView = lazy(() =>
  import('./components/PlayCoachView').then((m) => ({ default: m.PlayCoachView }))
);
const GameReviewView = lazy(() =>
  import('./components/GameReviewView').then((m) => ({ default: m.GameReviewView }))
);
const LearnRoadmap = lazy(() =>
  import('./components/LearnRoadmap').then((m) => ({ default: m.LearnRoadmap }))
);
const ChallengeView = lazy(() =>
  import('./components/ChallengeView').then((m) => ({ default: m.ChallengeView }))
);
const AnalysisView = lazy(() =>
  import('./components/AnalysisView').then((m) => ({ default: m.AnalysisView }))
);
const InsightsView = lazy(() =>
  import('./components/InsightsView').then((m) => ({ default: m.InsightsView }))
);
const MistakesDrill = lazy(() =>
  import('./components/MistakesDrill').then((m) => ({ default: m.MistakesDrill }))
);
const TrainHub = lazy(() =>
  import('./components/TrainHub').then((m) => ({ default: m.TrainHub }))
);

type AppView =
  | 'home'
  | 'hub'
  | 'play'
  | 'review'
  | 'roadmap'
  | 'challenge'
  | 'analysis'
  | 'classroom'
  | 'endgames'
  | 'insights'
  | 'drills';

export function App() {
  const [view, setView] = useState<AppView>('home');
  const [lightUi, setLightUi] = useState<boolean>(() => loadLightUi());
  const [drills, setDrills] = useState<MistakeDrillItem[]>(() => loadMistakeDrills());
  const [savedGames, setSavedGames] = useState<SavedGameRecord[]>(() => loadSavedGames());
  const [userStats, setUserStats] = useState<UserStatsProfile>(() => loadUserStats());
  const [completedLessons, setCompletedLessons] = useState<string[]>(() =>
    loadCompletedLessons()
  );
  const [playerElo, setPlayerElo] = useState<number>(() => loadPlayerElo());
  const [activeLesson, setActiveLesson] = useState<LessonNode>(LESSONS[0]);
  const [analysisFen, setAnalysisFen] = useState<string | null>(null);
  const [playInitialFen, setPlayInitialFen] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingReview, setPendingReview] = useState<{
    pgn: string;
    white: string;
    black: string;
  } | null>(null);

  const runCloudSync = useCallback(async (uid: string) => {
    setIsSyncing(true);
    try {
      const cloud = await pullCloudData(uid);
      if (cloud.stats) {
        setUserStats(cloud.stats);
        saveUserStats(cloud.stats);
      }
      if (cloud.games.length > 0) {
        setSavedGames((prev) => {
          const seen = new Set(cloud.games.map((g) => g.pgn.trim()));
          const merged = [...cloud.games, ...prev.filter((g) => !seen.has(g.pgn.trim()))].slice(0, 30);
          saveGameHistory(merged);
          return merged;
        });
      }
      if (cloud.drills.length > 0) {
        setDrills((prev) => {
          const seen = new Set(cloud.drills.map((d) => `${d.fen}|${d.bestMoveUci}`));
          const merged = [
            ...cloud.drills,
            ...prev.filter((d) => !seen.has(`${d.fen}|${d.bestMoveUci}`)),
          ].slice(0, 100);
          saveMistakeDrills(merged);
          return merged;
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user ?? null;
      setCloudUser(u);
      if (u) runCloudSync(u.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setCloudUser(u);
      if (u) runCloudSync(u.id);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [runCloudSync]);

  const handleToggleLightUi = useCallback(() => {
    setLightUi((prev) => {
      const next = !prev;
      saveLightUi(next);
      return next;
    });
  }, []);

  const handleBackupImported = useCallback((payload: BackupPayload) => {
    setDrills(payload.drills);
    setSavedGames(payload.games);
    setCompletedLessons(payload.completedLessons);
    setPlayerElo(payload.playerElo);
    setUserStats(payload.stats);
    setLightUi(payload.lightUi);
  }, []);

  const handleSaveMistakes = useCallback((newItems: MistakeDrillItem[]) => {
    setDrills((prev) => {
      const existingFens = new Set(prev.map((d) => `${d.fen}|${d.playedUci}`));
      const uniqueNew = newItems.filter(
        (item) => !existingFens.has(`${item.fen}|${item.playedUci}`)
      );
      if (uniqueNew.length === 0) return prev;
      const merged = [...uniqueNew, ...prev].slice(0, 100);
      saveMistakeDrills(merged);
      if (cloudUser) {
        uniqueNew.forEach((item) => syncDrillToCloud(cloudUser.id, item));
      }
      return merged;
    });
  }, [cloudUser]);

  const handleSaveGame = useCallback((record: SavedGameRecord) => {
    setSavedGames((prev) => {
      const filtered = prev.filter((g) => g.pgn.trim() !== record.pgn.trim());
      const updated = [record, ...filtered].slice(0, 30);
      saveGameHistory(updated);
      return updated;
    });
    if (cloudUser) {
      syncGameToCloud(cloudUser.id, record);
    }
    const nextElo = Math.round((400 + (record.whiteAccuracy / 100) * 2000) / 25) * 25;
    setPlayerElo(nextElo);
    savePlayerElo(nextElo);
  }, [cloudUser]);

  const handleLiveGameCompleted = useCallback(
    (record: SavedGameRecord, outcome: 'win' | 'loss' | 'draw') => {
      handleSaveGame(record);
      setUserStats((prev) => {
        const tc = record.timeControl ?? 'rapid';
        const cat = prev.categories[tc];
        const delta = outcome === 'win' ? 12 : outcome === 'loss' ? -10 : 0;
        const nextRating = Math.max(400, cat.rating + delta);
        const updated: UserStatsProfile = {
          ...prev,
          totalGames: prev.totalGames + 1,
          categories: {
            ...prev.categories,
            [tc]: {
              ...cat,
              rating: nextRating,
              highest: Math.max(cat.highest, nextRating),
              games: cat.games + 1,
              wins: cat.wins + (outcome === 'win' ? 1 : 0),
              losses: cat.losses + (outcome === 'loss' ? 1 : 0),
              draws: cat.draws + (outcome === 'draw' ? 1 : 0),
              sparkline: [...cat.sparkline.slice(-14), nextRating],
            },
          },
        };
        saveUserStats(updated);
        if (cloudUser) {
          syncProfileToCloud(cloudUser.id, updated);
        }
        return updated;
      });
    },
    [handleSaveGame, cloudUser]
  );

  const handleCompleteLesson = useCallback((lessonId: string) => {
    setCompletedLessons((prev) => {
      if (prev.includes(lessonId)) return prev;
      const updated = [...prev, lessonId];
      saveCompletedLessons(updated);
      return updated;
    });
    setUserStats((prev) => {
      const updated = { ...prev, totalLessons: prev.totalLessons + 1 };
      saveUserStats(updated);
      return updated;
    });
  }, []);

  const handleRecordDrillAttempt = useCallback((id: string, solved: boolean) => {
    setDrills((prev) => {
      const updated = prev.map((d) =>
        d.id === id
          ? {
              ...d,
              attempts: d.attempts + 1,
              solvedCount: solved ? d.solvedCount + 1 : d.solvedCount,
            }
          : d
      );
      saveMistakeDrills(updated);
      return updated;
    });
    if (solved) {
      setUserStats((prev) => {
        const puz = prev.categories.puzzles;
        const nextRating = puz.rating + 8;
        const updated: UserStatsProfile = {
          ...prev,
          totalPuzzles: prev.totalPuzzles + 1,
          categories: {
            ...prev.categories,
            puzzles: {
              ...puz,
              rating: nextRating,
              highest: Math.max(puz.highest, nextRating),
              games: puz.games + 1,
              wins: puz.wins + 1,
              sparkline: [...puz.sparkline.slice(-14), nextRating],
            },
          },
        };
        saveUserStats(updated);
        return updated;
      });
    }
  }, []);

  const handleRemoveDrill = useCallback((id: string) => {
    setDrills((prev) => {
      const updated = prev.filter((d) => d.id !== id);
      saveMistakeDrills(updated);
      return updated;
    });
    if (cloudUser) {
      deleteDrillFromCloud(cloudUser.id, id);
    }
  }, [cloudUser]);

  const handleSendToReview = useCallback(
    (pgn: string, whiteName: string, blackName: string) => {
      setPendingReview({ pgn, white: whiteName, black: blackName });
      setView('review');
    },
    []
  );

  const handleHomeNav = (target: NavTarget) => {
    switch (target) {
      case 'home':
        setView('home');
        break;
      case 'play':
        setPlayInitialFen(null);
        setView('play');
        break;
      case 'puzzles':
        setView('drills');
        break;
      case 'learn':
        setView('roadmap');
        break;
      case 'today': {
        const daily = LESSONS.find((l) => !completedLessons.includes(l.id)) ?? LESSONS[0];
        setActiveLesson(daily);
        setView('challenge');
        break;
      }
      case 'connect':
        setView('review');
        break;
      case 'more':
        setView('hub');
        break;
      case 'review':
        setView('review');
        break;
      case 'insights':
        setView('insights');
        break;
    }
  };

  const handleHubNavigate = (dest: string) => {
    if (dest === 'practice') {
      const tacticalLesson = LESSONS.find((l) => l.phase === 'tactics') ?? LESSONS[0];
      setActiveLesson(tacticalLesson);
      setView('challenge');
      return;
    }
    if (dest === 'analysis' || dest === 'classroom' || dest === 'endgames') {
      setAnalysisFen(null);
      setView(dest);
      return;
    }
    setView(dest as AppView);
  };

  const handleLoadOpeningInAnalysis = async (movesLine: string) => {
    const { Chess } = await import('chess.js');
    const c = new Chess();
    for (const san of movesLine.split(' ')) {
      try {
        c.move(san);
      } catch {
        break;
      }
    }
    setAnalysisFen(c.fen());
    setView('analysis');
  };

  if (view === 'home') {
    return (
      <>
        <HomeDashboard
          games={savedGames}
          stats={userStats}
          drillsCount={drills.length}
          lightUi={lightUi}
          cloudUser={cloudUser}
          onOpenAuth={() => setShowAuthModal(true)}
          onToggleLightUi={handleToggleLightUi}
          onNavigate={handleHomeNav}
          onOpenGameInReview={(game) =>
            handleSendToReview(game.pgn, game.whiteName, game.blackName)
          }
          onBackupImported={handleBackupImported}
        />
        {showAuthModal && (
          <AuthModal
            user={cloudUser}
            isSyncing={isSyncing}
            onClose={() => setShowAuthModal(false)}
            onSyncNow={() => {
              if (cloudUser) runCloudSync(cloudUser.id);
            }}
          />
        )}
      </>
    );
  }

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="h-3.5 w-3.5" /> },
    { id: 'hub', label: 'Train Hub', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'play', label: 'Play Coach', icon: <Swords className="h-3.5 w-3.5" /> },
    { id: 'roadmap', label: 'Learn', icon: <GraduationCap className="h-3.5 w-3.5" /> },
    { id: 'review', label: 'Game Review', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'analysis', label: 'Analysis', icon: <Microscope className="h-3.5 w-3.5" /> },
    { id: 'drills', label: 'My Mistakes', icon: <Target className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#16181d] text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Top Navigation */}
      <header className="shrink-0 border-b border-slate-800/80 bg-[#16181d]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <button
            type="button"
            onClick={() => setView('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#81b64c]/50 bg-[#81b64c]/15 text-[#81b64c]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-100">
                Grandmaster Coach
              </h1>
              <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Cpu className="h-3 w-3 text-[#81b64c]" />
                <span>Personal Chess Coach &amp; Game Analyzer</span>
              </p>
            </div>
          </button>

          <nav className="flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-[#21242b] p-1 sm:w-auto">
            {navItems.map((item) => {
              const active =
                view === item.id ||
                (item.id === 'roadmap' && view === 'challenge') ||
                (item.id === 'analysis' &&
                  (view === 'classroom' || view === 'endgames'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#81b64c] text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  {item.icon}
                  {item.label}
                  {item.id === 'drills' && drills.length > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                        active
                          ? 'bg-slate-950/20 text-slate-950'
                          : 'bg-[#eb6150]/25 text-[#ff8b7d]'
                      }`}
                    >
                      {drills.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`mx-auto w-full max-w-7xl flex-1 min-h-0 px-3 sm:px-4 ${
          view === 'play' ? 'overflow-y-auto py-3 lg:overflow-hidden' : 'overflow-y-auto py-4 sm:py-5'
        }`}
      >
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center text-sm font-semibold text-slate-400">
              Loading module...
            </div>
          }
        >
          {view === 'hub' && (
            <TrainHub
              onNavigate={handleHubNavigate}
              completedLessonsCount={completedLessons.length}
              totalLessonsCount={LESSONS.length}
              drillsCount={drills.length}
              reviewedGamesCount={savedGames.length}
              playerElo={playerElo}
            />
          )}

          {view === 'play' && (
            <PlayCoachView
              playerElo={playerElo}
              username={userStats.username}
              initialFen={playInitialFen}
              onSendToReview={handleSendToReview}
              onGameCompleted={handleLiveGameCompleted}
            />
          )}

          {view === 'review' && (
            <GameReviewView
              initialPgn={pendingReview?.pgn}
              initialWhite={pendingReview?.white}
              initialBlack={pendingReview?.black}
              onSaveMistakes={handleSaveMistakes}
              onSaveGame={handleSaveGame}
              savedGames={savedGames}
              onNewGame={() => {
                setPlayInitialFen(null);
                setView('play');
              }}
              onPlayFromFen={(fen) => {
                setPlayInitialFen(fen);
                setView('play');
              }}
            />
          )}

          {view === 'roadmap' && (
            <LearnRoadmap
              completedLessons={completedLessons}
              onStartLesson={(lesson) => {
                setActiveLesson(lesson);
                setView('challenge');
              }}
              onPlayCoach={() => setView('play')}
              onLoadOpeningInAnalysis={handleLoadOpeningInAnalysis}
            />
          )}

          {view === 'challenge' && (
            <ChallengeView
              lesson={activeLesson}
              onCompleteLesson={handleCompleteLesson}
              onBackToRoadmap={() => setView('roadmap')}
              onOpenInAnalysis={(fen) => {
                setAnalysisFen(fen);
                setView('analysis');
              }}
            />
          )}

          {(view === 'analysis' || view === 'classroom' || view === 'endgames') && (
            <AnalysisView initialFen={analysisFen} initialMode={view} />
          )}

          {view === 'insights' && (
            <InsightsView
              savedGames={savedGames}
              drills={drills}
              playerElo={playerElo}
              completedLessonsCount={completedLessons.length}
            />
          )}

          {view === 'drills' && (
            <MistakesDrill
              drills={drills}
              onRecordAttempt={handleRecordDrillAttempt}
              onRemoveDrill={handleRemoveDrill}
              onGoToReview={() => setView('review')}
            />
          )}
        </Suspense>
      </main>
    </div>
  );
}

export default App;
