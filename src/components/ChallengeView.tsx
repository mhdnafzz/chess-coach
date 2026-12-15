import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lightbulb,
  Microscope,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LessonNode } from '../data/lessons';
import { speakAsCoach, stopCoachSpeech } from '../utils/coachSpeech';
import { soundFx } from '../utils/sound';
import { BoardView } from './BoardView';
import { CoachAvatar } from './CoachAvatars';

interface ChallengeViewProps {
  lesson: LessonNode;
  onCompleteLesson: (lessonId: string) => void;
  onBackToRoadmap: () => void;
  onOpenInAnalysis: (fen: string) => void;
}

export const ChallengeView: React.FC<ChallengeViewProps> = ({
  lesson,
  onCompleteLesson,
  onBackToRoadmap,
  onOpenInAnalysis,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [wrongSquare, setWrongSquare] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const challenge = lesson.challenges[stepIdx];
  const total = lesson.challenges.length;
  const progressPct = Math.round(((stepIdx + (status === 'correct' ? 1 : 0)) / total) * 100);

  const solvedFen = useMemo(() => {
    if (status !== 'correct') return challenge.fen;
    try {
      const c = new Chess(challenge.fen);
      c.move({
        from: challenge.solutionUci.slice(0, 2),
        to: challenge.solutionUci.slice(2, 4),
        promotion: challenge.solutionUci[4],
      });
      return c.fen();
    } catch {
      return challenge.fen;
    }
  }, [challenge, status]);

  useEffect(() => {
    if (!voiceOn) {
      stopCoachSpeech();
      return;
    }
    const text = status === 'correct' ? challenge.successText : challenge.prompt;
    speakAsCoach('david', text, true);
    return () => {
      stopCoachSpeech();
    };
  }, [voiceOn, stepIdx, status, challenge]);

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (status === 'correct') return false;
    const uci = `${from}${to}${promotion ?? ''}`;

    try {
      const c = new Chess(challenge.fen);
      const m = c.move({ from, to, promotion });
      if (!m) return false;
    } catch {
      return false;
    }

    if (
      uci === challenge.solutionUci ||
      uci.slice(0, 4) === challenge.solutionUci.slice(0, 4)
    ) {
      setStatus('correct');
      setWrongSquare(null);
      soundFx.playSuccess();
      if (stepIdx === total - 1) {
        onCompleteLesson(lesson.id);
      }
      return true;
    } else {
      setStatus('wrong');
      setWrongSquare(to);
      soundFx.playError();
      return false;
    }
  };

  const handleNext = () => {
    if (stepIdx < total - 1) {
      setStepIdx((i) => i + 1);
      setStatus('playing');
      setWrongSquare(null);
      setShowHint(false);
    } else {
      onBackToRoadmap();
    }
  };

  const handleRetake = () => {
    setStepIdx(0);
    setStatus('playing');
    setWrongSquare(null);
    setShowHint(false);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(challenge.fen).catch(() => {});
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 1800);
    }
  };

  const feedbackOverlay = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (status === 'correct') {
      const dest = challenge.solutionUci.slice(2, 4);
      styles[dest] = { backgroundColor: 'rgba(129, 182, 76, 0.5)' };
    } else if (status === 'wrong' && wrongSquare) {
      styles[wrongSquare] = { backgroundColor: 'rgba(235, 97, 80, 0.55)' };
    }
    return styles;
  }, [status, challenge.solutionUci, wrongSquare]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
      {/* Left: Interactive Challenge Board */}
      <div className="space-y-3">
        <div className="relative">
          <BoardView
            fen={status === 'correct' ? solvedFen : challenge.fen}
            orientation={challenge.playerColor === 'w' ? 'white' : 'black'}
            interactive={status !== 'correct'}
            playerColor={challenge.playerColor}
            onMove={handleMove}
            hintSquare={showHint && status !== 'correct' ? challenge.hintSquare : null}
            highlightSquares={feedbackOverlay}
            badge={
              status === 'correct'
                ? { square: challenge.solutionUci.slice(2, 4), classification: 'best' }
                : status === 'wrong' && wrongSquare
                ? { square: wrongSquare, classification: 'miss' }
                : null
            }
          />
        </div>
      </div>

      {/* Right: Lesson Header, Progress Bar, Coach Prompt & Controls */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#21242b] p-5 shadow-2xl">
        <div className="space-y-4">
          {/* Top Header */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToRoadmap}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16181d] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Roadmap
            </button>
            <h2 className="text-base font-extrabold text-slate-100">
              🎓 {lesson.title}
            </h2>
            <button
              type="button"
              onClick={() => setVoiceOn((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#16181d] text-slate-300 hover:text-white"
              title="Toggle Voice Readout"
            >
              {voiceOn ? <Volume2 className="h-4 w-4 text-[#81b64c]" /> : <VolumeX className="h-4 w-4" />}
            </button>
          </div>

          {/* Challenge Progress Bar */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">
                Challenge {stepIdx + 1}/{total}
              </span>
              <span className="text-[#81b64c]">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#16181d]">
              <div
                className="h-full rounded-full bg-[#81b64c] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Coach Prompt Bubble */}
          <div className="flex items-start gap-3 pt-2">
            <div className="shrink-0 overflow-hidden rounded-xl border border-slate-700/80 bg-[#16181d] shadow-md">
              <CoachAvatar coachId="david" size={60} />
            </div>
            <div className="relative flex-1 rounded-xl bg-white px-4 py-3 text-sm text-slate-900 shadow-md">
              <span
                className="absolute top-5 -left-1.5 h-3 w-3 rotate-45 bg-white"
                aria-hidden="true"
              />
              <p className="font-semibold text-slate-800">{challenge.prompt}</p>
            </div>
          </div>

          {/* Success / Error Feedback Box */}
          {status === 'correct' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#81b64c]/60 bg-[#81b64c]/15 p-3.5 text-sm text-[#b7eb85]">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-[#81b64c]" />
              <div>
                <p className="font-bold">{challenge.successText}</p>
              </div>
            </div>
          )}

          {status === 'wrong' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#eb6150]/60 bg-[#eb6150]/15 p-3.5 text-sm text-rose-200">
              <X className="mt-0.5 h-5 w-5 shrink-0 text-[#eb6150]" />
              <p className="font-semibold">
                Not quite—try looking for a stronger move or click Hint below.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-6 space-y-3 border-t border-slate-700/60 pt-4">
          {status === 'correct' && (
            <button
              type="button"
              onClick={handleNext}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#81b64c] py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-[#8ec458]"
            >
              <span>{stepIdx < total - 1 ? 'Next Challenge' : 'Complete Lesson'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#262930] py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              {copiedMsg ? 'Copied' : 'Share'}
            </button>
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#262930] py-2 text-xs font-semibold text-amber-300 hover:border-amber-500/50"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Hint
            </button>
            <button
              type="button"
              onClick={handleRetake}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#262930] py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake
            </button>
            <button
              type="button"
              onClick={() => onOpenInAnalysis(challenge.fen)}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#262930] py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <Microscope className="h-3.5 w-3.5" />
              Analysis
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
