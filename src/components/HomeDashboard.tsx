import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Bell, Cloud, Cog, Download, Search, Sparkles, Sun, Moon, Upload, X } from 'lucide-react';
import type {
  SavedGameRecord,
  StatCategoryKey,
  UserStatsProfile,
} from '../types/chess';
import {
  downloadKokoroVoice,
  subscribeKokoroState,
  type KokoroProgressState,
} from '../utils/coachSpeech';
import {
  exportBackupJson,
  importBackupJson,
  type BackupPayload,
} from '../utils/storage';

export type NavTarget =
  | 'home'
  | 'play'
  | 'puzzles'
  | 'learn'
  | 'today'
  | 'connect'
  | 'more'
  | 'review'
  | 'insights';

interface HomeDashboardProps {
  games: SavedGameRecord[];
  stats: UserStatsProfile;
  drillsCount: number;
  lightUi: boolean;
  cloudUser?: User | null;
  onOpenAuth?: () => void;
  onToggleLightUi: () => void;
  onNavigate: (target: NavTarget) => void;
  onOpenGameInReview: (game: SavedGameRecord) => void;
  onBackupImported?: (payload: BackupPayload) => void;
}

function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function inferOutcome(g: SavedGameRecord, username: string): 'win' | 'loss' | 'draw' {
  if (g.userOutcome) return g.userOutcome;
  if (g.result === '1/2-1/2') return 'draw';
  const userIsWhite =
    g.whiteName.toLowerCase() === username.toLowerCase() ||
    g.whiteName.toLowerCase() === 'you';
  if (g.result === '1-0') return userIsWhite ? 'win' : 'loss';
  if (g.result === '0-1') return userIsWhite ? 'loss' : 'win';
  return 'win';
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  games,
  stats,
  drillsCount,
  lightUi,
  cloudUser = null,
  onOpenAuth,
  onToggleLightUi,
  onNavigate,
  onOpenGameInReview,
  onBackupImported,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCat, setExpandedCat] = useState<StatCategoryKey | null>('blitz');
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [kokoroState, setKokoroState] = useState<KokoroProgressState>({
    status: 'idle',
    progress: 0,
    loadedMb: 0,
    totalMb: 88.6,
  });
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeKokoroState((s) => {
      setKokoroState(s);
    });
  }, []);

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chess-coach-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Backup exported!');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = importBackupJson(text);
      onBackupImported?.(payload);
      setBackupMessage('Backup imported successfully!');
    } catch {
      setBackupMessage('Invalid backup JSON file.');
    }
    e.target.value = '';
  };

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return games.slice(0, 6);
    return games
      .filter(
        (g) =>
          g.whiteName.toLowerCase().includes(q) ||
          g.blackName.toLowerCase().includes(q) ||
          (g.openingName ?? '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [games, searchQuery]);

  // Theme tokens
  const canvasBg = lightUi ? 'bg-[#f1f1ef] text-[#1c1c1c]' : 'bg-[#1c1c1c] text-white';
  const railBg = lightUi
    ? 'bg-white border-r border-black/10'
    : 'bg-[#252525]';
  const cardBg = lightUi
    ? 'bg-white border border-black/10'
    : 'bg-[#252525]';
  const tileBg = lightUi
    ? 'bg-white hover:bg-[#e8e8e5] border border-black/10'
    : 'bg-[#313131] hover:bg-[#3a3a3a]';
  const dividerCls = lightUi ? 'divide-black/10 border-black/10' : 'divide-[#303030] border-[#303030]';
  const primaryText = lightUi ? 'text-[#1c1c1c]' : 'text-white';
  const secondaryText = lightUi ? 'text-[#5c5c5c]' : 'text-[#9e9e9e]';
  const mutedText = lightUi ? 'text-[#7d7d7d]' : 'text-[#7d7d7d]';

  const navItems: Array<{
    id: NavTarget;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M12 3L3 10.5V21h6v-6h6v6h6V10.5L12 3z" />
        </svg>
      ),
    },
    {
      id: 'play',
      label: 'Play',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M12 4a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 0 0 12 4zm-2.5 7.5c0 .9-.7 1.7-1.4 2.3l-.9 3.2h9.6l-.9-3.2c-.7-.6-1.4-1.4-1.4-2.3H9.5zM6 18.5h12V21H6v-2.5z" />
        </svg>
      ),
    },
    {
      id: 'puzzles',
      label: 'Puzzles',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4c-1.1 0-2 .9-2 2v3.8h1.5a2.5 2.5 0 0 1 0 5H2V19c0 1.1.9 2 2 2h3.8v-1.5a2.5 2.5 0 0 1 5 0V21H17c1.1 0 2-.9 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z" />
        </svg>
      ),
    },
    {
      id: 'learn',
      label: 'Learn',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3zm-7 9.18V16l7 4 7-4v-3.82l-7 3.82-7-3.82z" />
        </svg>
      ),
    },
    {
      id: 'today',
      label: 'Today',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2H7zm12 8H5v10h14V10z" />
        </svg>
      ),
    },
    {
      id: 'connect',
      label: 'Connect',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
        </svg>
      ),
    },
    {
      id: 'more',
      label: 'More',
      icon: (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor">
          <circle cx="5" cy="12" r="2.2" />
          <circle cx="12" cy="12" r="2.2" />
          <circle cx="19" cy="12" r="2.2" />
        </svg>
      ),
    },
  ];

  const categoryOrder: StatCategoryKey[] = ['blitz', 'puzzles', 'rapid', 'bullet'];

  const renderCategoryIcon = (key: StatCategoryKey) => {
    if (key === 'blitz') {
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#f5a623]" fill="currentColor">
          <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
        </svg>
      );
    }
    if (key === 'puzzles') {
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#f5a623]" fill="currentColor">
          <path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5a2.5 2.5 0 0 0-5 0V5H4c-1.1 0-2 .9-2 2v3.8h1.5a2.5 2.5 0 0 1 0 5H2V19c0 1.1.9 2 2 2h3.8v-1.5a2.5 2.5 0 0 1 5 0V21H17c1.1 0 2-.9 2-2v-4h1.5a2.5 2.5 0 0 0 0-5z" />
        </svg>
      );
    }
    if (key === 'rapid') {
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#7fa650]" fill="currentColor">
          <path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61l1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a8.994 8.994 0 0 0 7.03-14.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#a88865]" fill="currentColor">
        <path d="M14 4c-1.8 0-3.5 1-4.5 2.5L4 12v8h8l5.5-5.5C19 13.5 20 11.8 20 10c0-3.3-2.7-6-6-6z" />
      </svg>
    );
  };

  return (
    <div className={`flex min-h-screen w-full flex-col md:h-screen md:flex-row md:overflow-hidden ${canvasBg}`}>
      {/* MOBILE TOP BAR (< md) */}
      <header className={`flex items-center justify-between px-4 py-3 md:hidden ${railBg}`}>
        <div className="flex items-center gap-1.5">
          <svg width="18" height="22" viewBox="0 0 24 28" aria-hidden="true">
            <circle cx="12" cy="6.5" r="4.5" fill="#7fa650" />
            <path d="M8 12h8l-1.2 4 2.2 6H7l2.2-6L8 12z" fill="#7fa650" />
            <rect x="5" y="22.5" width="14" height="3.5" rx="1.2" fill="#7fa650" />
          </svg>
          <span className={`text-lg font-extrabold tracking-tight ${primaryText}`}>
            Chess<span className="text-xs font-bold">.coach</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth?.()}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b9b9b] hover:text-white"
            aria-label="Cloud Sync"
            title={cloudUser ? `Synced: ${cloudUser.email}` : 'Sign In / Cloud Sync'}
          >
            <Cloud className={`h-4 w-4 ${cloudUser ? 'text-[#7fa650]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onToggleLightUi}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b9b9b] hover:text-white"
            aria-label="Toggle Theme"
          >
            {lightUi ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b9b9b] hover:text-white"
            aria-label="Settings"
          >
            <Cog className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="relative"
            aria-label="Notifications"
          >
            <Bell className={`h-[18px] w-[18px] ${primaryText}`} />
            <span className="absolute -top-1.5 -right-2 rounded-full bg-[#e04f44] px-1.5 text-[10px] font-extrabold text-white">
              {drillsCount > 0 ? drillsCount : 2}
            </span>
          </button>
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#3a3a3a] text-xs font-extrabold text-white">
            {stats.username.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </header>

      {/* COLUMN 1: Left Navigation Rail (Desktop >= md) */}
      <aside className={`hidden w-[196px] shrink-0 flex-col justify-between py-6 select-none md:flex ${railBg}`}>
        <div>
          {/* Brand Logo */}
          <div className="mb-7 flex items-center gap-1.5 px-5">
            <svg width="20" height="24" viewBox="0 0 24 28" aria-hidden="true">
              <circle cx="12" cy="6.5" r="4.5" fill="#7fa650" />
              <path d="M8.5 6.5a4 4 0 0 1 3.5-4" stroke="#95bd62" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M8 12h8l-1.2 4 2.2 6H7l2.2-6L8 12z" fill="#7fa650" />
              <path d="M9.2 12l-.8 4-1 5h3l.5-9H9.2z" fill="#95bd62" opacity="0.65" />
              <rect x="5" y="22.5" width="14" height="3.5" rx="1.2" fill="#7fa650" />
            </svg>
            <div className="flex items-baseline">
              <span className={`text-[19px] font-extrabold tracking-tight ${primaryText}`}>
                Chess
              </span>
              <span className={`mb-0.5 self-end text-[13px] font-bold ${primaryText}`}>
                .coach
              </span>
            </div>
          </div>

          {/* Primary Navigation List */}
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = item.id === 'home';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative flex h-11 w-full cursor-pointer items-center gap-3.5 px-5 text-[13.5px] transition ${
                    isActive
                      ? `${primaryText} font-bold`
                      : 'font-semibold text-[#9b9b9b] hover:text-white'
                  }`}
                >
                  {isActive && (
                    <span className="absolute left-0 h-6 w-[4px] rounded-r-full bg-[#81b64c]" />
                  )}
                  <span className={isActive ? 'text-[#81b64c]' : ''}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Links */}
        <div className="flex flex-col gap-3.5 px-5 text-[13px] font-semibold text-[#9b9b9b]">
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex cursor-pointer items-center gap-3 transition hover:text-white"
          >
            <Cog className="h-4 w-4" />
            <span>Settings</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth?.()}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9b9b9b] hover:text-white"
            aria-label="Cloud Sync"
            title={cloudUser ? `Synced: ${cloudUser.email}` : 'Sign In / Cloud Sync'}
          >
            <Cloud className={`h-4 w-4 ${cloudUser ? 'text-[#7fa650]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onToggleLightUi}
            className="flex cursor-pointer items-center gap-3 transition hover:text-white"
          >
            {lightUi ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <span>{lightUi ? 'Dark UI' : 'Light UI'}</span>
          </button>
        </div>
      </aside>

      {/* COLUMN 2: Center Workspace */}
      <main className="flex-1 overflow-y-auto px-4 py-4 md:px-7 md:py-6">
        {/* Top Search & Help Bar */}
        <div className="mb-7 flex items-center gap-3.5">
          <div
            className={`flex h-10 w-full max-w-[340px] items-center justify-between rounded-full px-4 ${
              lightUi ? 'bg-white border border-black/10' : 'bg-[#313131]'
            }`}
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className={`w-full bg-transparent text-sm placeholder-[#7d7d7d] focus:outline-none ${primaryText}`}
            />
            <Search className={`h-4 w-4 shrink-0 ${lightUi ? 'text-slate-600' : 'text-[#e5e5e5]'}`} />
          </div>

          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#7fa650] text-sm font-extrabold text-[#7fa650] transition hover:bg-[#7fa650]/15"
            title="Coach & Shortcut Guide"
          >
            ?
          </button>
        </div>

        {/* 4-Card Quick Action Grid */}
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {/* Tile 1: New Game */}
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className={`flex aspect-[1.12/1] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl transition ${tileBg}`}
          >
            <svg width="36" height="44" viewBox="0 0 40 48" aria-hidden="true">
              <circle cx="20" cy="11" r="7.5" fill="#f3f4f6" />
              <path d="M20 3.5a7.5 7.5 0 0 1 0 15V3.5z" fill="#d1d5db" opacity="0.65" />
              <rect x="13" y="18.5" width="14" height="3" rx="1.5" fill="#d4af37" />
              <path d="M14 21.5h12l-2 10 4 8.5H12l4-8.5-2-10z" fill="#f3f4f6" />
              <path d="M20 21.5h6l-2 10 4 8.5h-8v-18.5z" fill="#d1d5db" opacity="0.6" />
              <rect x="8.5" y="40" width="23" height="4.5" rx="2" fill="#d4af37" />
            </svg>
            <span className={`text-[13px] font-bold ${primaryText}`}>New Game</span>
          </button>

          {/* Tile 2: Puzzles */}
          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className={`flex aspect-[1.12/1] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl transition ${tileBg}`}
          >
            <svg width="42" height="42" viewBox="0 0 44 44" aria-hidden="true">
              {/* Top-left */}
              <path d="M4 4h16v6a3 3 0 0 1 0 6v4H4V4z" fill="#c2c2c2" />
              {/* Top-right */}
              <path d="M22 4h18v16h-6a3 3 0 0 0-6 0h-6V4z" fill="#a8a8a8" />
              {/* Bottom-left */}
              <path d="M4 22h16v6a3 3 0 0 0 0 6v6H4V22z" fill="#a8a8a8" />
              {/* Bottom-right (Signature Green) */}
              <path d="M22 22h18v18H22v-6a3 3 0 0 1 0-6v-6z" fill="#7fa650" />
            </svg>
            <span className={`text-[13px] font-bold ${primaryText}`}>Puzzles</span>
          </button>

          {/* Tile 3: Lessons */}
          <button
            type="button"
            onClick={() => onNavigate('learn')}
            className={`flex aspect-[1.12/1] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl transition ${tileBg}`}
          >
            <svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
              <rect x="4" y="4" width="7" height="36" rx="2" fill="#5c4332" />
              <path d="M11 4h20a2 2 0 0 1 2 2v28H11V4z" fill="#c4b08b" />
              <rect x="14" y="10" width="14" height="3" rx="1" fill="#8b7355" opacity="0.55" />
              <path d="M11 34h21v5a1 1 0 0 1-1 1H11v-6z" fill="#ece5d5" />
            </svg>
            <span className={`text-[13px] font-bold ${primaryText}`}>Lessons</span>
          </button>

          {/* Tile 4: vs Computer */}
          <button
            type="button"
            onClick={() => onNavigate('play')}
            className={`flex aspect-[1.12/1] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl transition ${tileBg}`}
          >
            <svg width="48" height="42" viewBox="0 0 48 42" aria-hidden="true">
              <rect x="7" y="4" width="34" height="23" rx="2.5" fill="#d1d5db" />
              <rect x="9.5" y="6.5" width="29" height="18" rx="1" fill="#6b8299" />
              <path d="M3 28h42l3 8H0l3-8z" fill="#b8bec7" />
              <rect x="19" y="31" width="10" height="2" rx="1" fill="#8c94a0" />
            </svg>
            <span className={`text-[13px] font-bold ${primaryText}`}>vs Computer</span>
          </button>
        </div>

        {/* Completed Games Header */}
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className={`text-[19px] font-extrabold tracking-tight ${primaryText}`}>
            Completed Games
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('review')}
            className={`cursor-pointer p-1 text-[10px] transition hover:opacity-75 ${primaryText}`}
            title="Open Full Game Review & PGN Analyzer"
          >
            ▶
          </button>
        </div>

        {/* Completed Games Data Table */}
        <div className={`overflow-hidden rounded-xl ${cardBg}`}>
          {/* Header Row */}
          <div className={`grid grid-cols-[2fr_0.7fr_0.9fr] sm:grid-cols-[2.3fr_0.8fr_1fr_0.8fr_1.1fr] px-3.5 sm:px-5 py-3 text-[11px] font-semibold ${mutedText}`}>
            <span className="pl-7">Players</span>
            <span className="text-center">Result</span>
            <span className="text-center">Accuracy</span>
            <span className="hidden text-center sm:block">Moves</span>
            <span className="hidden text-right sm:block">Date</span>
          </div>

          <div className={`divide-y ${dividerCls}`}>
            {filteredGames.map((g) => {
              const outcome = inferOutcome(g, stats.username);
              const tc = g.timeControl ?? 'rapid';
              const wWon = g.result === '1-0';
              const bWon = g.result === '0-1';

              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onOpenGameInReview(g)}
                  className={`grid w-full cursor-pointer grid-cols-[2fr_0.7fr_0.9fr] sm:grid-cols-[2.3fr_0.8fr_1fr_0.8fr_1.1fr] items-center px-3.5 sm:px-5 py-3 text-left transition ${
                    lightUi ? 'hover:bg-black/5' : 'hover:bg-[#2d2d2d]'
                  }`}
                >
                  {/* Col 1: Time Control + Players */}
                  <div className="flex items-center gap-3 min-w-0">
                    {tc === 'rapid' ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#7fa650]" fill="currentColor">
                        <path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61l1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a8.994 8.994 0 0 0 7.03-14.61z" />
                      </svg>
                    ) : tc === 'blitz' ? (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#f5a623]" fill="currentColor">
                        <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[#a88865]" fill="currentColor">
                        <path d="M14 4c-1.8 0-3.5 1-4.5 2.5L4 12v8h8l5.5-5.5C19 13.5 20 11.8 20 10c0-3.3-2.7-6-6-6z" />
                      </svg>
                    )}

                    <div className="min-w-0 text-[12.5px] font-bold leading-snug">
                      <div className="flex items-center gap-1.5 truncate">
                        {wWon && <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#7fa650]" />}
                        <span className={`truncate ${primaryText}`}>
                          {g.whiteName}{' '}
                          {g.whiteRating && (
                            <span className={`font-medium ${secondaryText}`}>({g.whiteRating})</span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        {bWon && <span className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#7fa650]" />}
                        <span className={`truncate ${primaryText}`}>
                          {g.blackName}{' '}
                          {g.blackRating && (
                            <span className={`font-medium ${secondaryText}`}>({g.blackRating})</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Col 2: Result */}
                  <div className="flex justify-center">
                    {outcome === 'win' ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7fa650] text-xs font-extrabold text-[#1c1c1c]">
                        +
                      </span>
                    ) : outcome === 'loss' ? (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e04f44] text-xs font-extrabold text-[#1c1c1c]">
                        -
                      </span>
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7a7a7a] text-xs font-extrabold text-[#1c1c1c]">
                        /
                      </span>
                    )}
                  </div>

                  {/* Col 3: Accuracy */}
                  <div className={`flex flex-col items-center text-[12px] font-bold leading-snug ${primaryText}`}>
                    <span>{g.whiteAccuracy.toFixed(1)}</span>
                    <span>{g.blackAccuracy.toFixed(1)}</span>
                  </div>

                  {/* Col 4: Moves */}
                  <div className={`hidden text-center text-[13px] font-extrabold sm:block ${primaryText}`}>
                    {g.movesCount ?? 32}
                  </div>

                  {/* Col 5: Date */}
                  <div className="hidden text-right text-[12px] font-medium text-[#8c8c8c] sm:block">
                    {formatShortDate(g.date)}
                  </div>
                </button>
              );
            })}
          </div>

          <div className={`h-9 ${lightUi ? 'bg-black/5' : 'bg-[#222222]/50'}`} />
        </div>
      </main>

      {/* COLUMN 3: Right Stats & Profile Rail */}
      <aside className="flex w-full shrink-0 flex-col px-4 pt-2 pb-20 md:overflow-y-auto md:py-6 md:pr-6 lg:w-[285px] lg:px-0 lg:pr-6">
        {/* Top User Profile Bar (Desktop >= md) */}
        <div className="mb-7 hidden items-center justify-end gap-5 md:flex">
          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="relative cursor-pointer"
            title="Unread Mistake Drills & Daily Challenges"
          >
            <Bell className={`h-[18px] w-[18px] ${primaryText}`} />
            <span className="absolute -top-1.5 -right-2 rounded-full bg-[#e04f44] px-1.5 text-[10px] font-extrabold text-white">
              {drillsCount > 0 ? drillsCount : 2}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAuth?.()}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold transition ${
              cloudUser
                ? 'bg-[#7fa650]/20 text-[#9ad165]'
                : lightUi
                ? 'bg-black/10 text-[#1c1c1c] hover:bg-black/15'
                : 'bg-[#313131] text-slate-200 hover:bg-[#3a3a3a]'
            }`}
            title={cloudUser ? `Cloud Sync Active (${cloudUser.email})` : 'Sign In for Cloud Sync'}
          >
            <Cloud className="h-3.5 w-3.5" />
            <span>{cloudUser ? 'Synced' : 'Sign In'}</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className={`text-[13px] font-bold ${primaryText}`}>{stats.username}</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#3a3a3a] text-xs font-extrabold text-white">
              {stats.username.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </div>

        {/* Stats Header */}
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className={`text-[19px] font-extrabold tracking-tight ${primaryText}`}>Stats</h2>
          <button
            type="button"
            onClick={() => onNavigate('insights')}
            className={`cursor-pointer p-1 text-[10px] transition hover:opacity-75 ${primaryText}`}
            title="View Full Insights"
          >
            ▶
          </button>
        </div>

        {/* Unified Stats Accordion Card */}
        <div className={`overflow-hidden rounded-xl divide-y ${cardBg} ${dividerCls}`}>
          {/* Section 1: Activity Totals */}
          <div className="flex flex-col gap-2 px-4 py-3.5 text-[12px]">
            <div className="flex items-center justify-between">
              <span className={secondaryText}>Games</span>
              <span className={`font-extrabold ${primaryText}`}>{stats.totalGames}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={secondaryText}>Puzzles</span>
              <span className={`font-extrabold ${primaryText}`}>{stats.totalPuzzles}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className={secondaryText}>Lessons</span>
              <span className={`font-extrabold ${primaryText}`}>{stats.totalLessons}</span>
            </div>
          </div>

          {/* Sections 2-5: Rating Accordions */}
          {categoryOrder.map((key) => {
            const cat = stats.categories[key];
            const isOpen = expandedCat === key;

            const pts = cat.sparkline;
            const minVal = Math.min(...pts) - 10;
            const maxVal = Math.max(...pts) + 10;
            const w = 260;
            const h = 48;
            const coords = pts.map((val, i) => {
              const x = pts.length > 1 ? (i / (pts.length - 1)) * w : w / 2;
              const y = h - ((val - minVal) / Math.max(1, maxVal - minVal)) * (h - 6) - 3;
              return { x, y };
            });
            const linePath = coords
              .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
              .join(' ');
            const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

            return (
              <div key={key}>
                <button
                  type="button"
                  onClick={() => setExpandedCat(isOpen ? null : key)}
                  className={`flex w-full cursor-pointer items-center justify-between px-4 py-3.5 transition ${
                    lightUi ? 'hover:bg-black/5' : 'hover:bg-[#2c2c2c]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {renderCategoryIcon(key)}
                    <span className={`text-[13.5px] font-bold ${primaryText}`}>{cat.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[13.5px] font-extrabold ${primaryText}`}>
                      {cat.rating}
                    </span>
                    <span className={`text-[8px] ${primaryText}`}>{isOpen ? '▲' : '▼'}</span>
                  </div>
                </button>

                {isOpen && (
                  <div>
                    {/* Edge-to-Edge Green Rating Sparkline */}
                    <svg viewBox={`0 0 ${w} ${h}`} className="block h-12 w-full" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id={`spark-${key}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="rgba(127, 166, 80, 0.3)" />
                          <stop offset="100%" stopColor="rgba(127, 166, 80, 0)" />
                        </linearGradient>
                      </defs>
                      <path d={areaPath} fill={`url(#spark-${key})`} />
                      <path d={linePath} fill="none" stroke="#7fa650" strokeWidth="2" />
                    </svg>

                    {/* Detailed Metrics */}
                    <div className="flex flex-col gap-2 px-4 py-3 text-[12px]">
                      <div className="flex items-center justify-between">
                        <span className={secondaryText}>Last 30 Days</span>
                        <span className={`font-extrabold ${primaryText}`}>{cat.last30Days}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={secondaryText}>Highest</span>
                        <span className={`font-extrabold ${primaryText}`}>{cat.highest}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={secondaryText}>Games</span>
                        <span className={`font-extrabold ${primaryText}`}>{cat.games}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={secondaryText}>W/L/D</span>
                        <span className="font-extrabold">
                          <span className="text-[#7fa650]">{cat.wins}</span>
                          <span className={secondaryText}> / </span>
                          <span className="text-[#e04f44]">{cat.losses}</span>
                          <span className={secondaryText}> / </span>
                          <span className={secondaryText}>{cat.draws}</span>
                        </span>
                      </div>
                    </div>

                    <div className="px-4 pb-3 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate('insights')}
                        className={`cursor-pointer text-[11px] font-semibold transition hover:underline ${mutedText}`}
                      >
                        Full Stats
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* MOBILE BOTTOM NAVIGATION BAR (< md) */}
      <nav
        className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t py-1.5 md:hidden ${railBg} ${
          lightUi ? 'border-black/10' : 'border-[#303030]'
        }`}
      >
        {(['home', 'play', 'puzzles', 'learn', 'more'] as const).map((id) => {
          const item = navItems.find((n) => n.id === id)!;
          const isActive = id === 'home';
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-bold ${
                isActive ? 'text-[#81b64c]' : 'text-[#9b9b9b]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#303030] bg-[#252525] p-5 text-white shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold">Coach &amp; Shortcuts</h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="rounded p-1 text-[#9e9e9e] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-[#d1d5db]">
              <li>• <strong>Stockfish 19 Engine:</strong> All evaluations, hints, and coach explanations run directly in your browser.</li>
              <li>• <strong>Visual Idea Hint (💡):</strong> Highlights weak/target squares in coral-red and draws amber threat &amp; candidate plan arrows.</li>
              <li>• <strong>Game Review Shortcuts:</strong> Use <kbd className="rounded bg-[#313131] px-1.5 py-0.5">←</kbd> / <kbd className="rounded bg-[#313131] px-1.5 py-0.5">→</kbd> arrow keys to step through moves.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Quick Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#303030] bg-[#252525] p-5 text-white shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold">Workspace Settings</h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded p-1 text-[#9e9e9e] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-[#313131] px-3.5 py-2.5">
                <span className="font-semibold">UI Theme</span>
                <button
                  type="button"
                  onClick={onToggleLightUi}
                  className="rounded-lg bg-[#7fa650] px-3 py-1 font-bold text-[#1c1c1c]"
                >
                  {lightUi ? 'Switch to Dark' : 'Switch to Light'}
                </button>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#313131] px-3.5 py-2.5">
                <span className="font-semibold">Engine</span>
                <span className="font-mono text-[#7fa650]">Stockfish 19 WASM</span>
              </div>

              {/* Opt-in Neural HD Voice */}
              <div className="rounded-xl bg-[#313131] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">Neural HD Voice</div>
                    <div className="text-[11px] text-[#9e9e9e]">
                      HD Neural Coach Voice (Kokoro-82M)
                    </div>
                  </div>
                  {kokoroState.status === 'ready' ? (
                    <span className="rounded-lg bg-[#7fa650]/20 px-2.5 py-1 font-bold text-[#9ad165]">
                      HD Voice Ready
                    </span>
                  ) : kokoroState.status === 'downloading' ? (
                    <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-mono font-bold text-amber-300">
                      Downloading Voice ({kokoroState.progress}%)
                    </span>
                  ) : kokoroState.status === 'error' ? (
                    <button
                      type="button"
                      onClick={() => downloadKokoroVoice()}
                      className="cursor-pointer rounded-lg bg-[#e04f44] px-2.5 py-1 font-bold text-white hover:opacity-90"
                    >
                      Retry Download
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => downloadKokoroVoice()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7fa650] px-2.5 py-1 font-bold text-[#1c1c1c] hover:bg-[#8ec458]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Download
                    </button>
                  )}
                </div>
              </div>

              {/* Cloud Sync */}
              <div className="flex items-center justify-between rounded-xl bg-[#313131] px-3.5 py-2.5">
                <span className="font-semibold">Cloud Sync</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettingsModal(false);
                    onOpenAuth?.();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#7fa650] px-3 py-1 font-bold text-[#1c1c1c]"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  {cloudUser ? 'Synced ✓' : 'Sign In'}
                </button>
              </div>

              {/* Cross-Device JSON Backup */}
              <div className="rounded-xl bg-[#313131] p-3">
                <div className="mb-2 font-bold text-white">Cross-Device Backup</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#252525] px-3 py-2 font-bold text-white hover:bg-black/40"
                  >
                    <Download className="h-3.5 w-3.5 text-[#7fa650]" />
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#252525] px-3 py-2 font-bold text-white hover:bg-black/40"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#f5a623]" />
                    Import JSON
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
                {backupMessage && (
                  <p className="mt-2 text-[11px] font-semibold text-[#9ad165]">
                    {backupMessage}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
