// tslint:disable
/* eslint-disable */
import {
  Info,
  Play,
  RotateCw,
  Settings,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  DIFFICULTY_PRESETS,
  DUELIST_ROSTER,
  getConfig,
  getDuelistByLevel,
  getMusicUrlForTrack,
  LIGHTING_PRESETS,
  THEME,
} from './constants';
import {Game} from './Game';
import {loadProgress, saveProgress} from './progress';
import {TUTORIAL_STEPS, TutorialCard} from './tutorial';
import IsoldeFrenchMusic from './IsoldeFrenchMusic';
import KaelNordicMusic from './KaelNordicMusic';
import KyronSynthMusic from './KyronSynthMusic';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import {
  createTouchState,
  GuardSwipePad,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import type {
  AttackLine,
  BoutSummary,
  DifficultyMode,
  DuelHudState,
  DuelistRankLetter,
  LightingMode,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  gameAudio,
  GameState,
  MenuOverlay,
  useAutoFocus,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';
import {
  playTieredVictoryFanfare,
  VICTORY_TIER_CONFIG,
  VictoryCelebrationBackdrop,
} from './VictoryCelebration';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

const TOTAL_LEVELS = DUELIST_ROSTER.length;
const LIGHTING_ORDER: LightingMode[] = ['noon', 'sunset', 'midnight', 'fog'];
const DIFFICULTY_ORDER: DifficultyMode[] = ['squire', 'musketeer', 'grandmaster'];

const LINE_CUE: Record<
  AttackLine,
  {key: string; action: string; shortLabel: string; arrow: string}
> = {
  overhead: {key: 'W', action: 'HIGH GUARD', shortLabel: 'HIGH', arrow: '▲'},
  rightFlank: {key: 'A', action: 'LEFT GUARD', shortLabel: 'LEFT', arrow: '◀'},
  leftFlank: {key: 'D', action: 'RIGHT GUARD', shortLabel: 'RIGHT', arrow: '▶'},
  thrust: {key: 'S', action: 'STEP BACK', shortLabel: 'BACK', arrow: '▼'},
};

const ZONE_SHORT_LABEL: Record<string, string> = {
  head: 'HIGH LINE',
  chest: 'CENTER LINE',
  leftShoulder: 'L. HIGH FLANK',
  rightShoulder: 'R. HIGH FLANK',
  leftHip: 'L. FLANK',
  rightHip: 'R. FLANK',
};

const INITIAL_HUD: DuelHudState = {
  playerHealth: getConfig('playerMaxHealth'),
  playerMaxHealth: getConfig('playerMaxHealth'),
  playerBreath: getConfig('playerMaxBreath'),
  playerMaxBreath: getConfig('playerMaxBreath'),
  enemyName: 'Sir Aldric',
  enemyTitle: 'Castle Courtyard · Plate Knight',
  arenaName: 'Castle Courtyard',
  enemyHealth: getConfig('aldricMaxHealth'),
  enemyMaxHealth: getConfig('aldricMaxHealth'),
  rallyCount: 0,
  rallyMultiplier: 1,
  phase: 'neutral',
  activeGuard: 'none',
  incomingLine: null,
  exposedZones: [],
  introTaunt: 'Draw your steel, challenger—let honor judge your guard!',
  introProgress: 0,
  isPhase2: false,
  phase2BannerTitle: '',
  phase2BannerBadge: '',
  phase2BannerCallout: '',
  comboIndex: 0,
  comboTotal: 0,
  comboName: '',
  cueProgress: 0,
  riposteRemaining: 0,
  impactFlash: 0,
  isFinisherSlowMo: false,
  isFeinting: false,
  isStaggered: false,
  feedbackText: 'EN GARDE!',
  feedbackTone: 'gold',
  feedbackId: 0,
};

/** Tapered diamond-pointed thin-filigree bar matching classic swashbuckler serif HUD. */
function FiligreeMeter({
  pct,
  fillGradient,
  align = 'left',
  heightClass = 'h-[10px] sm:h-[12px]',
}: {
  pct: number;
  fillGradient: string;
  align?: 'left' | 'right';
  heightClass?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const clip =
    'polygon(7px 0%, calc(100% - 7px) 0%, 100% 50%, calc(100% - 7px) 100%, 7px 100%, 0% 50%)';

  return (
    <div
      className={`relative w-full ${heightClass} p-[1px] bg-gradient-to-r from-amber-200/70 via-amber-100/90 to-amber-200/70 shadow-sm`}
      style={{clipPath: clip}}>
      <div
        className="relative w-full h-full bg-zinc-950/75 overflow-hidden"
        style={{clipPath: clip}}>
        <div
          className={`absolute top-0 bottom-0 transition-all duration-100 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{
            width: `${clamped}%`,
            background: fillGradient,
          }}
        />
        <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
      </div>
    </div>
  );
}

const RANK_STYLE: Record<
  DuelistRankLetter,
  {ring: string; text: string; bg: string; glow: string; motto: string}
> = {
  S: {
    ring: 'border-amber-300',
    text: 'text-amber-300',
    bg: 'bg-gradient-to-br from-amber-500/35 via-yellow-500/20 to-amber-900/40',
    glow: '0 0 22px rgba(251, 191, 36, 0.55)',
    motto: 'Flawless mastery of timing and steel',
  },
  A: {
    ring: 'border-emerald-300',
    text: 'text-emerald-300',
    bg: 'bg-gradient-to-br from-emerald-500/30 via-teal-600/20 to-emerald-950/40',
    glow: '0 0 18px rgba(52, 211, 153, 0.45)',
    motto: 'Commanding poise and razor ripostes',
  },
  B: {
    ring: 'border-sky-300',
    text: 'text-sky-300',
    bg: 'bg-gradient-to-br from-sky-500/25 via-slate-600/20 to-slate-900/40',
    glow: '0 0 14px rgba(56, 189, 248, 0.35)',
    motto: 'Solid bladework under pressure',
  },
  C: {
    ring: 'border-amber-600/80',
    text: 'text-amber-200/90',
    bg: 'bg-gradient-to-br from-amber-800/30 via-zinc-800/30 to-zinc-950/50',
    glow: '0 0 10px rgba(217, 119, 6, 0.25)',
    motto: 'Hard-fought victory—sharpen your parry',
  },
};

/** Sleek serif & thin-filigree victory scorecard displaying Rank, Longest Rally, Parry Accuracy & No-Hit Bonus. */
function MatchScorecard({
  summary,
  totalScore,
}: {
  summary: BoutSummary | null;
  totalScore: number;
}) {
  if (!summary) return null;
  const st = RANK_STYLE[summary.rank];
  const longestRallyLabel =
    summary.longestRallyCount > 0
      ? `x${summary.longestRallyMult.toFixed(1)}`
      : 'x1.0';

  return (
    <div className="w-full flex flex-col gap-2">
      {/* Compact single-line strip for ultra-short landscape viewports (<= 450px) */}
      <div className="hidden [@media(max-height:450px)]:flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-zinc-950/85 border border-amber-400/50 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`font-black text-base ${st.text}`}
            style={{fontFamily: THEME.fontDisplay}}>
            RANK {summary.rank}
          </span>
          <span className="text-amber-100 font-bold uppercase tracking-wider text-[11px]">
            {summary.title}
          </span>
        </div>
        <span className="text-amber-200/90 font-semibold">
          {summary.parryAccuracy}% Parries · Rally {longestRallyLabel}
          {summary.noHitBonus > 0 ? ` · +${summary.noHitBonus} No-Hit` : ''}
        </span>
      </div>

      {/* Full Filigree Scorecard (hidden on ultra-short <= 450px viewports so CTAs stay visible) */}
      <div className="[@media(max-height:450px)]:hidden w-full rounded-xl bg-zinc-950/80 border border-amber-400/50 p-3 flex flex-col gap-2.5 shadow-inner">
        {/* Rank Crest + Swashbuckler Title */}
        <div className="flex items-center gap-3">
          <div
            className={`w-14 h-14 shrink-0 rounded-full border-2 ${st.ring} ${st.bg} flex items-center justify-center`}
            style={{boxShadow: st.glow}}>
            <span
              className={`text-3xl font-black leading-none ${st.text}`}
              style={{fontFamily: THEME.fontDisplay}}>
              {summary.rank}
            </span>
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[10px] font-bold tracking-[0.2em] text-amber-300/85 uppercase">
              Swashbuckler Rank
            </span>
            <span
              className={`text-xl font-black tracking-wide leading-tight uppercase ${st.text}`}
              style={{fontFamily: THEME.fontDisplay}}>
              {summary.title}
            </span>
            <span className="text-[11px] text-amber-100/75 truncate">
              {st.motto}
            </span>
          </div>
          <div className="flex flex-col items-end shrink-0">
            <span className="text-[9px] tracking-[0.16em] text-amber-200/70 uppercase">
              Score
            </span>
            <span
              className="text-base font-black text-amber-200"
              style={{fontFamily: THEME.fontDisplay}}>
              {totalScore}
            </span>
          </div>
        </div>

        {/* Thin Gold Filigree Rule */}
        <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-amber-400/50 to-transparent" />

        {/* 3 Key Mastery Stats: Longest Rally | Parry Accuracy | No-Hit Bonus */}
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-slate-900/90 border border-slate-700/80 px-1.5 py-2 flex flex-col items-center">
            <span className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">
              Longest Rally
            </span>
            <span
              className="text-base sm:text-lg font-black text-amber-300 leading-tight mt-0.5"
              style={{fontFamily: THEME.fontDisplay}}>
              {longestRallyLabel}
            </span>
            <span className="text-[10px] text-slate-400">
              {summary.longestRallyCount > 0
                ? `${summary.longestRallyCount} clash${summary.longestRallyCount > 1 ? 'es' : ''}`
                : 'Clean duel'}
            </span>
          </div>

          <div className="rounded-lg bg-slate-900/90 border border-slate-700/80 px-1.5 py-2 flex flex-col items-center">
            <span className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">
              Parry Accuracy
            </span>
            <span
              className="text-base sm:text-lg font-black text-emerald-300 leading-tight mt-0.5"
              style={{fontFamily: THEME.fontDisplay}}>
              {summary.parryAccuracy}%
            </span>
            <span className="text-[10px] text-slate-400">
              {summary.successfulParries}/{summary.totalDefenses} parries
            </span>
          </div>

          <div className="rounded-lg bg-slate-900/90 border border-slate-700/80 px-1.5 py-2 flex flex-col items-center">
            <span className="text-[9px] font-bold tracking-wider text-amber-200/75 uppercase">
              No-Hit Bonus
            </span>
            {summary.noHitBonus > 0 ? (
              <>
                <span
                  className="text-base sm:text-lg font-black text-amber-300 leading-tight mt-0.5"
                  style={{fontFamily: THEME.fontDisplay}}>
                  +{summary.noHitBonus}
                </span>
                <span className="text-[10px] font-bold text-emerald-300 uppercase tracking-wide">
                  Flawless!
                </span>
              </>
            ) : (
              <>
                <span
                  className="text-base sm:text-lg font-black text-slate-400 leading-tight mt-0.5"
                  style={{fontFamily: THEME.fontDisplay}}>
                  —
                </span>
                <span className="text-[10px] text-rose-300/85">
                  {summary.hitsTaken} hit{summary.hitsTaken > 1 ? 's' : ''} taken
                </span>
              </>
            )}
          </div>
        </div>

        {/* Bonus Critical Weak-Point Ripostes Footer */}
        <div className="flex items-center justify-between text-[11px] text-amber-100/80 px-1">
          <span>
            Critical Weak-Point Ripostes:{' '}
            <strong className="text-amber-300">
              {summary.criticalRipostes}
            </strong>
          </span>
          <span className="text-emerald-300/90 font-semibold">
            Bout Bonus +{summary.victoryBonus} pts
          </span>
        </div>
      </div>
    </div>
  );
}

/** Delicate SVG filigree flourish for the centered Rally multiplier counter. */
function FiligreeDivider({flip = false}: {flip?: boolean}) {
  return (
    <svg
      viewBox="0 0 180 14"
      className={`w-20 sm:w-44 h-2 sm:h-3 text-amber-200/85 ${flip ? 'rotate-180' : ''}`}
      fill="none"
      aria-hidden="true">
      <path
        d="M4 10 H68 C78 10 84 4 90 2 C96 4 102 10 112 10 H176"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M72 10 C79 13 85 11 90 7 C95 11 101 13 108 10"
        stroke="currentColor"
        strokeWidth="0.95"
        strokeLinecap="round"
      />
      <circle cx="90" cy="4.5" r="1.4" fill="currentColor" />
    </svg>
  );
}

export default function App() {
  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const isMobile = useIsMobile();
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Inject thematic Google Fonts (Cinzel + Crimson Pro)
  useEffect(() => {
    const linkId = 'swashbuckler-fonts';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;900&family=Crimson+Pro:wght@500;600;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);
  // Set after "Select Opponent" so the next bout keeps the score earned so far.
  const carryScoreRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicVolume, setMusicVolume] = useState<number>(() =>
    Math.max(0, Math.min(1, getConfig('defaultMusicVolume') ?? 0.25)),
  );
  const [showMobileVolumePop, setShowMobileVolumePop] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const [saved] = useState(() => loadProgress(TOTAL_LEVELS));
  const [difficulty, setDifficulty] = useState<DifficultyMode>(
    saved.difficulty,
  );
  const [clearedTiers, setClearedTiers] = useState(saved.clearedTiers);
  const [isTutorial, setIsTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const tutorialDone = isTutorial && tutorialStep >= TUTORIAL_STEPS.length;
  const [difficultyPulse, setDifficultyPulse] = useState(true);
  const [unlockedByTier, setUnlockedByTier] = useState<
    Record<DifficultyMode, number>
  >(() => ({
    ...saved.unlockedByTier,
    squire: Math.max(saved.unlockedByTier.squire, startLevel),
  }));
  const [wonFinalByTier, setWonFinalByTier] = useState(saved.wonFinalByTier);
  const highestUnlockedLevel = unlockedByTier[difficulty];
  const wonFinalBout = wonFinalByTier[difficulty];
  const [selectedLevel, setSelectedLevel] = useState(
    () => unlockedByTier[difficulty],
  );
  const [lightingMode, setLightingMode] = useState<LightingMode>(
    getDuelistByLevel(selectedLevel).defaultLighting,
  );
  const [lightingPinnedByUser, setLightingPinnedByUser] = useState(false);
  const [hud, setHud] = useState<DuelHudState>(INITIAL_HUD);
  const [boutSummary, setBoutSummary] = useState<BoutSummary | null>(null);
  const [victoryFanfareNonce, setVictoryFanfareNonce] = useState(0);
  const fanfareForcePlayRef = useRef(false);
  const [damageVignette, setDamageVignette] = useState(0);
  const [showBriefHint, setShowBriefHint] = useState(true);

  useTouchReset(
    touchRef,
    gameState.status,
    showTouchControls,
    isGameMenuOpen || isHowToPlayOpen,
  );

  // Sync saved Playground unlock progress once resume state resolves
  useEffect(() => {
    setUnlockedByTier((prev) => ({
      ...prev,
      squire: Math.max(prev.squire, startLevel),
    }));
  }, [startLevel]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
      setSelectedLevel(gameState.level);
      if (!lightingPinnedByUser) {
        setLightingMode(getDuelistByLevel(gameState.level).defaultLighting);
      }
    }
  }, [gameState.level, lightingPinnedByUser]);

  const prevStatusRef = useRef<GameState['status']>(gameState.status);
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = gameState.status;
    if (gameState.status === prevStatus) return;

    if (gameState.status === 'LEVEL_COMPLETE') {
      const nextUnlock = Math.min(TOTAL_LEVELS, gameState.level + 1);
      setUnlockedByTier((prev) => ({
        ...prev,
        [difficulty]: Math.max(prev[difficulty], nextUnlock),
      }));
    } else if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      setUnlockedByTier((prev) => ({
        ...prev,
        [difficulty]: TOTAL_LEVELS,
      }));
      setWonFinalByTier((prev) => ({
        ...prev,
        [difficulty]: true,
      }));
      setClearedTiers((prev) =>
        prev[difficulty] ? prev : {...prev, [difficulty]: true},
      );
    } else if (gameState.status === 'GAME_OVER') {
      if (difficulty === 'musketeer') {
        const steppedBack = Math.max(1, gameState.level - 1);
        setUnlockedByTier((prev) => ({
          ...prev,
          musketeer: Math.min(prev.musketeer, steppedBack),
        }));
      } else if (difficulty === 'grandmaster') {
        setUnlockedByTier((prev) => ({
          ...prev,
          grandmaster: 1,
        }));
      }
    }
  }, [gameState.status, gameState.level, difficulty]);

  useEffect(() => {
    saveProgress({difficulty, unlockedByTier, clearedTiers, wonFinalByTier});
  }, [difficulty, unlockedByTier, clearedTiers, wonFinalByTier]);

  // Turn off the gentle difficulty pulse flash after 6 seconds
  useEffect(() => {
    if (!difficultyPulse) return;
    const timer = window.setTimeout(() => {
      setDifficultyPulse(false);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [difficultyPulse]);

  // Trigger tiered musical victory fanfare when defeating Commander Kyron.
  // Respects musicMuted on auto-play, while the explicit "Fanfare" replay button plays on demand.
  useEffect(() => {
    if (gameState.status !== 'VICTORY') return;
    const forcedReplay = fanfareForcePlayRef.current;
    fanfareForcePlayRef.current = false;
    const isMutedForFanfare = forcedReplay
      ? false
      : musicMuted || musicVolume <= 0.005;
    const fanfareVol = forcedReplay
      ? Math.max(0.32, Math.min(1, musicVolume > 0.05 ? musicVolume * 1.4 : 0.4))
      : Math.max(0.28, Math.min(1, musicVolume * 1.4));
    const stopFanfare = playTieredVictoryFanfare(
      difficulty,
      fanfareVol,
      isMutedForFanfare,
    );
    return () => {
      stopFanfare();
    };
  }, [
    gameState.status,
    difficulty,
    victoryFanfareNonce,
    musicVolume,
    musicMuted,
  ]);

  // Auto-hide non-blocking control hint after 5s of gameplay
  useEffect(() => {
    if (gameState.status !== 'PLAYING') {
      setShowBriefHint(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowBriefHint(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [gameState.status, gameKey]);

  // Single unified Escape key handler (How to Play -> Volume Popover -> Pause Menu -> ExitChat on Title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (isHowToPlayOpen) {
        e.preventDefault();
        gameAudio.playCrispClick();
        setIsHowToPlayOpen(false);
        return;
      }
      if (showMobileVolumePop) {
        e.preventDefault();
        setShowMobileVolumePop(false);
        return;
      }
      if (gameStateRef.current.status === 'PLAYING') {
        e.preventDefault();
        gameAudio.playCrispClick();
        setIsGameMenuOpen((prev) => !prev);
        return;
      }
      if (gameStateRef.current.status === 'START') {
        exitChat({}).catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitChat, isHowToPlayOpen, showMobileVolumePop]);

  useEffect(() => {
    const canHandleBackKey = ['PLAYING', 'PAUSED'].includes(gameState.status);
    (window as unknown as Record<string, unknown>).canHandleBackKey =
      canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // --- Game Init / Run Control ---
  const startRun = useCallback(
    (level: number, score: number) => {
      const clampedLevel = Math.min(Math.max(1, level), TOTAL_LEVELS);
      levelStartScoreRef.current = score;
      prevLevelRef.current = clampedLevel;
      runWonRef.current = false;
      carryScoreRef.current = false;
      setIsTutorial(false);
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement
      ) {
        document.activeElement.blur();
      }
      setSelectedLevel(clampedLevel);
      setBoutSummary(null);
      setShowMobileVolumePop(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      if (!lightingPinnedByUser) {
        setLightingMode(getDuelistByLevel(clampedLevel).defaultLighting);
      }
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: clampedLevel,
        score,
      }));
      setGameKey((prev) => prev + 1);

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, lightingPinnedByUser],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  // Tiered Defeat Fallback Logic:
  // - Squire: Rematch the same opponent (keep level & preserved level-start score)
  // - Musketeer: Fall back 1 opponent (clamped at Sir Aldric)
  // - Grandmaster: True Gantlet reset to Sir Aldric (Bout 1)
  const handleDefeatRetry = useCallback(() => {
    const curLevel = gameStateRef.current.level;
    if (difficulty === 'squire') {
      startRun(curLevel, levelStartScoreRef.current);
    } else if (difficulty === 'musketeer') {
      const fallbackLevel = Math.max(1, curLevel - 1);
      // If falling back to previous opponent, start with fair base score for that tier
      const fallbackScore =
        fallbackLevel === curLevel
          ? levelStartScoreRef.current
          : Math.floor(levelStartScoreRef.current * 0.75);
      startRun(fallbackLevel, fallbackScore);
    } else {
      // Grandmaster Gantlet reset to Sir Aldric
      startRun(1, 0);
    }
  }, [difficulty, startRun]);

  const startSelectedDuel = useCallback(() => {
    if (selectedLevel > highestUnlockedLevel) {
      gameAudio.playErrorBuzz();
      return;
    }
    if (
      (persistenceEnabled || carryScoreRef.current) &&
      !runWonRef.current &&
      selectedLevel === gameStateRef.current.level
    ) {
      startRun(selectedLevel, levelStartScoreRef.current);
    } else {
      startRun(selectedLevel, 0);
    }
  }, [highestUnlockedLevel, persistenceEnabled, selectedLevel, startRun]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const startTutorial = useCallback(() => {
    Object.assign(sharedInputRef.current, createInitialInputSnapshot());
    (document.activeElement as HTMLElement | null)?.blur();
    setIsGameMenuOpen(false);
    setShowMobileVolumePop(false);
    setTutorialStep(0);
    setIsTutorial(true);
    if (!lightingPinnedByUser) {
      setLightingMode(getDuelistByLevel(1).defaultLighting);
    }
    setGameState((prev) => ({...prev, status: 'PLAYING'}));
    setGameKey((prev) => prev + 1);
  }, [lightingPinnedByUser]);

  const leaveTutorial = useCallback(() => {
    setIsTutorial(false);
    setIsGameMenuOpen(false);
    if (!lightingPinnedByUser) {
      setLightingMode(getDuelistByLevel(selectedLevel).defaultLighting);
    }
    setGameState((prev) => ({...prev, status: 'START'}));
  }, [lightingPinnedByUser, selectedLevel]);

  const selectTitleDifficulty = useCallback(
    (mode: DifficultyMode) => {
      gameAudio.playCrispClick();
      if (mode !== difficulty) carryScoreRef.current = false;
      setDifficulty(mode);
      setDifficultyPulse(false);
      const maxAllowed = unlockedByTier[mode];
      setSelectedLevel((cur) => {
        if (cur > maxAllowed) {
          setLightingPinnedByUser(false);
          setLightingMode(getDuelistByLevel(maxAllowed).defaultLighting);
          return maxAllowed;
        }
        return cur;
      });
    },
    [difficulty, unlockedByTier],
  );

  // When leaving the Grand Victory screen for Main Menu, auto-advance the selection screen to the next tier
  const returnToMenuAfterVictory = useCallback(() => {
    const nextDiff: DifficultyMode | null =
      difficulty === 'squire'
        ? 'musketeer'
        : difficulty === 'musketeer'
          ? 'grandmaster'
          : null;
    if (nextDiff) {
      setDifficulty(nextDiff);
      setDifficultyPulse(true);
      const nextLvl = unlockedByTier[nextDiff];
      setSelectedLevel(nextLvl);
      setLightingPinnedByUser(false);
      setLightingMode(getDuelistByLevel(nextLvl).defaultLighting);
    } else {
      setSelectedLevel(1);
      setLightingPinnedByUser(false);
      setLightingMode(getDuelistByLevel(1).defaultLighting);
    }
    setGameState((prev) => ({...prev, status: 'START'}));
  }, [difficulty, unlockedByTier]);

  const cycleLighting = useCallback(() => {
    gameAudio.playCrispClick();
    setLightingPinnedByUser(true);
    setLightingMode((prev) => {
      const idx = LIGHTING_ORDER.indexOf(prev);
      return LIGHTING_ORDER[(idx + 1) % LIGHTING_ORDER.length];
    });
  }, []);

  const toggleMusicMute = useCallback(() => {
    gameAudio.playCrispClick();
    setMusicMuted((prev) => {
      const nextMuted = !prev;
      if (!nextMuted && musicVolume <= 0.01) {
        setMusicVolume(
          Math.max(0.15, getConfig('defaultMusicVolume') ?? 0.25),
        );
      }
      return nextMuted;
    });
  }, [musicVolume]);

  const handleMusicVolumeChange = useCallback((nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setMusicVolume(clamped);
    if (clamped <= 0.005) {
      setMusicMuted(true);
    } else {
      setMusicMuted(false);
    }
  }, []);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in the URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  const isMusicPlaying =
    ((gameState.status === 'START' && !autoStartPending) ||
      ['PLAYING', 'LEVEL_COMPLETE'].includes(gameState.status)) &&
    !isGameMenuOpen &&
    !isHowToPlayOpen;

  const effectiveMusicVolume =
    gameState.status === 'START' ? musicVolume * 0.65 : musicVolume;

  const musicPhase2 = gameState.status !== 'START' && hud.isPhase2;

  const activeDuelist = getDuelistByLevel(
    gameState.status === 'START' ? selectedLevel : isTutorial ? 1 : gameState.level,
  );
  const useKyronSynth = activeDuelist.musicTrack === 'kyron_synth';
  const useKaelNordic = activeDuelist.musicTrack === 'kael_nordic';
  const useIsoldeFrench = activeDuelist.musicTrack === 'isolde_french';
  const activeMusicUrl =
    useKyronSynth || useKaelNordic || useIsoldeFrench
      ? getConfig('backgroundMusicUrl')
      : getMusicUrlForTrack(activeDuelist.musicTrack);

  const startBtnRef = useAutoFocus<HTMLButtonElement>(
    gameState.status === 'START' && !autoStartPending && !isHowToPlayOpen,
  );
  const resumeBtnRef = useAutoFocus<HTMLButtonElement>(
    isGameMenuOpen && !isHowToPlayOpen,
  );

  // Trigger brief crimson peripheral flash whenever player takes damage
  const prevPlayerHpRef = useRef(hud.playerHealth);
  useEffect(() => {
    if (gameState.status !== 'PLAYING') {
      prevPlayerHpRef.current = hud.playerHealth;
      setDamageVignette(0);
      return;
    }
    if (hud.playerHealth < prevPlayerHpRef.current) {
      setDamageVignette(1);
    }
    prevPlayerHpRef.current = hud.playerHealth;
  }, [hud.playerHealth, gameState.status]);

  // Fade out damage vignette smoothly
  useEffect(() => {
    if (damageVignette <= 0.01) return;
    const timer = window.setInterval(() => {
      setDamageVignette((v) => {
        const next = v - 0.12;
        return next <= 0.02 ? 0 : next;
      });
    }, 25);
    return () => window.clearInterval(timer);
  }, [damageVignette]);

  const playerHpPct = Math.max(
    0,
    Math.min(100, (hud.playerHealth / Math.max(1, hud.playerMaxHealth)) * 100),
  );
  const playerBreathPct = Math.max(
    0,
    Math.min(100, (hud.playerBreath / Math.max(1, hud.playerMaxBreath)) * 100),
  );
  const isLowBreath = playerBreathPct <= 25 && !hud.isStaggered;
  const isComposedBreath = playerBreathPct >= 75 && !hud.isStaggered;
  const enemyHpPct = Math.max(
    0,
    Math.min(100, (hud.enemyHealth / Math.max(1, hud.enemyMaxHealth)) * 100),
  );

  const activeCue =
    hud.phase === 'windup' && hud.incomingLine
      ? LINE_CUE[hud.incomingLine]
      : null;
  // Squire: key box + edge glow. Musketeer: glow only. Grandmaster: read the blade.
  const showCueBox = isTutorial || assistOn || difficulty === 'squire';
  const showCueGlow = showCueBox || difficulty === 'musketeer';
  const flashIntensity = activeCue
    ? 0.55 + Math.abs(Math.sin(hud.cueProgress * Math.PI * 5)) * 0.45
    : 0;

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col bg-zinc-950 text-white select-none"
      style={{fontFamily: THEME.fontBody}}>
      <BackgroundMusic
        url={activeMusicUrl}
        isPlaying={
          isMusicPlaying &&
          !useKyronSynth &&
          !useKaelNordic &&
          !useIsoldeFrench
        }
        isMuted={musicMuted || musicVolume <= 0.005}
        volume={effectiveMusicVolume}
      />
      <IsoldeFrenchMusic
        isPlaying={isMusicPlaying && useIsoldeFrench}
        isMuted={musicMuted || musicVolume <= 0.005}
        volume={effectiveMusicVolume}
        isPhase2={musicPhase2}
      />
      <KaelNordicMusic
        isPlaying={isMusicPlaying && useKaelNordic}
        isMuted={musicMuted || musicVolume <= 0.005}
        volume={effectiveMusicVolume}
        isPhase2={musicPhase2}
      />
      <KyronSynthMusic
        isPlaying={isMusicPlaying && useKyronSynth}
        isMuted={musicMuted || musicVolume <= 0.005}
        volume={effectiveMusicVolume}
        isPhase2={musicPhase2}
      />

      {/* Main Full-Bleed 3D Canvas Viewport with Floating Thin-Filigree Serif HUD */}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden bg-slate-950">
        {/* Floating Minimalist Serif & Thin-Filigree Top HUD (transparent gradient scrim over arches) */}
        {gameState.status === 'PLAYING' && (
          <header
            className="absolute top-0 inset-x-0 w-full max-w-full overflow-x-hidden flex flex-wrap items-start justify-between gap-x-2 gap-y-1 px-2.5 sm:px-6 pt-2 pb-4 z-20 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(16,13,10,0.62) 0%, rgba(16,13,10,0.28) 65%, rgba(16,13,10,0) 100%)',
            }}>
            {/* TOP-LEFT: Player Royal-Blue/Gold Fortitude Meter & Opponent Sub-Bar */}
            <div className="flex flex-col gap-1 min-w-[92px] flex-1 max-w-[36%] sm:max-w-[29%]">
              <div className="flex items-baseline justify-between gap-1">
                <span
                  className="text-[10px] sm:text-sm font-semibold tracking-[0.14em] text-amber-50 uppercase truncate"
                  style={{
                    fontFamily: THEME.fontDisplay,
                    textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                  }}>
                  FORTITUDE
                </span>
                <span
                  className="text-[9px] sm:text-[11px] text-amber-100/85 font-semibold whitespace-nowrap"
                  style={{textShadow: '0 1px 4px rgba(0,0,0,0.9)'}}>
                  {hud.playerHealth}
                </span>
              </div>
              <FiligreeMeter
                pct={playerHpPct}
                fillGradient="linear-gradient(90deg, #1d4ed8 0%, #3b82f6 52%, #f5c451 100%)"
              />
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <div className="relative w-16 sm:w-28 shrink-0">
                  <FiligreeMeter
                    pct={enemyHpPct}
                    heightClass="h-[5px] sm:h-[6px]"
                    fillGradient={
                      hud.isPhase2
                        ? 'linear-gradient(90deg, #b45309 0%, #fbbf24 100%)'
                        : 'linear-gradient(90deg, #1e40af 0%, #60a5fa 100%)'
                    }
                  />
                  {/* 40% Fortitude Phase II Escalation Threshold Marker */}
                  <div
                    className="absolute top-[-1px] bottom-[-1px] w-[1.5px] bg-amber-200/85 pointer-events-none"
                    style={{left: '40%'}}
                  />
                </div>
                <span
                  className="text-[10px] sm:text-xs text-amber-50/90 truncate"
                  style={{textShadow: '0 1px 5px rgba(0,0,0,0.95)'}}>
                  {hud.enemyName}
                </span>
                {hud.isPhase2 && (
                  <span
                    className="px-1 py-0.5 text-[8px] sm:text-[9px] font-black tracking-wider uppercase bg-rose-900/90 border border-amber-300/70 text-amber-200 shrink-0"
                    style={{fontFamily: THEME.fontDisplay}}>
                    II
                  </span>
                )}
              </div>
            </div>

            {/* TOP-CENTER: Clean Centered Rally Multiplier Counter with Thin Filigree */}
            <div className="flex flex-col items-center justify-center min-w-0 shrink-0 px-0.5">
              <FiligreeDivider />
              <div
                className={`text-sm sm:text-2xl leading-none font-semibold tracking-wider transition-transform whitespace-nowrap ${
                  hud.rallyCount > 0
                    ? 'text-amber-100 scale-105'
                    : 'text-amber-50/90'
                }`}
                style={{
                  fontFamily: THEME.fontDisplay,
                  textShadow:
                    hud.rallyCount > 0
                      ? '0 0 14px rgba(251, 191, 36, 0.7), 0 1px 6px rgba(0,0,0,0.95)'
                      : '0 1px 6px rgba(0,0,0,0.95)',
                }}>
                {hud.rallyCount > 0
                  ? `Rally x${hud.rallyMultiplier.toFixed(1)}`
                  : `Rally x1`}
              </div>
              <FiligreeDivider flip />
            </div>

            {/* TOP-RIGHT: Breath/Stamina Bar + Subtle Arena Label, Lighting & Menu */}
            <div className="flex items-start justify-end gap-1.5 sm:gap-3 min-w-[118px] flex-1 max-w-[44%] sm:max-w-[33%]">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-1">
                  <span
                    className="text-[9px] sm:text-[11px] text-amber-100/85 font-semibold whitespace-nowrap"
                    style={{textShadow: '0 1px 4px rgba(0,0,0,0.9)'}}>
                    {hud.playerBreath}
                  </span>
                  <span
                    className={`text-[10px] sm:text-sm font-semibold tracking-[0.08em] sm:tracking-[0.12em] uppercase truncate ${
                      hud.isStaggered
                        ? 'text-rose-400 animate-pulse'
                        : isLowBreath
                          ? 'text-amber-300 animate-pulse'
                          : 'text-amber-50'
                    }`}
                    style={{
                      fontFamily: THEME.fontDisplay,
                      textShadow: '0 1px 6px rgba(0,0,0,0.9)',
                    }}>
                    {hud.isStaggered ? (
                      'STAGGERED!'
                    ) : isLowBreath ? (
                      'LOW BREATH!'
                    ) : isComposedBreath ? (
                      <>
                        <span className="sm:hidden">BREATH +15%</span>
                        <span className="hidden sm:inline">
                          BREATH +15% TOUCHÉ
                        </span>
                      </>
                    ) : (
                      'BREATH/STAMINA'
                    )}
                  </span>
                </div>
                <FiligreeMeter
                  pct={playerBreathPct}
                  align="right"
                  fillGradient={
                    hud.isStaggered
                      ? 'linear-gradient(90deg, #b91c1c 0%, #ef4444 100%)'
                      : isLowBreath
                        ? 'linear-gradient(90deg, #dc2626 0%, #f59e0b 65%, #fde047 100%)'
                        : 'linear-gradient(90deg, #4b7a6a 0%, #73a88e 55%, #9fd0b4 100%)'
                  }
                />
                <div className="flex items-center justify-end gap-1.5 sm:gap-2 mt-0.5 min-w-0 pointer-events-auto">
                  <span
                    className="text-[10px] sm:text-xs text-amber-50/85 truncate hidden md:inline"
                    style={{textShadow: '0 1px 5px rgba(0,0,0,0.95)'}}>
                    {hud.arenaName}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      cycleLighting();
                      e.currentTarget.blur();
                    }}
                    aria-label="Toggle arena lighting"
                    className="text-[9px] sm:text-[11px] text-amber-200 hover:text-white underline decoration-amber-300/60 underline-offset-2 whitespace-nowrap"
                    style={{textShadow: '0 1px 4px rgba(0,0,0,0.9)'}}>
                    {LIGHTING_PRESETS[lightingMode].label}
                  </button>

                  {/* Compact Music Mute Button & Inline Volume Slider */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        toggleMusicMute();
                        e.currentTarget.blur();
                      }}
                      aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                      title={musicMuted ? 'Unmute music' : 'Mute music'}
                      data-testid="hud-music-mute"
                      className="p-0.5 text-amber-200 hover:text-white transition-colors">
                      {musicMuted || musicVolume <= 0.005 ? (
                        <VolumeX size={13} />
                      ) : (
                        <Volume2 size={13} />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={musicMuted ? 0 : Math.round(musicVolume * 100)}
                      onChange={(e) => {
                        handleMusicVolumeChange(Number(e.target.value) / 100);
                      }}
                      onPointerUp={(e) => e.currentTarget.blur()}
                      onKeyUp={(e) => e.currentTarget.blur()}
                      aria-label="Music volume"
                      title={`Music Volume: ${musicMuted ? 0 : Math.round(musicVolume * 100)}%`}
                      data-testid="hud-music-volume"
                      className="hidden sm:block w-14 md:w-16 h-1.5 accent-amber-300 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        gameAudio.playCrispClick();
                        setShowMobileVolumePop((prev) => !prev);
                        e.currentTarget.blur();
                      }}
                      aria-label="Adjust music volume"
                      className="sm:hidden text-[9px] font-bold text-amber-200/95 px-1 py-0.5 rounded bg-zinc-950/60 border border-amber-200/40 whitespace-nowrap">
                      {musicMuted ? '0%' : `${Math.round(musicVolume * 100)}%`}
                    </button>
                  </div>
                </div>
              </div>

              {/* Top-right reserved exclusively for compact Menu button */}
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(true);
                }}
                data-testid="menu-button"
                style={{fontFamily: THEME.fontDisplay}}
                className="pointer-events-auto shrink-0 min-h-[36px] px-2 sm:px-2.5 py-1 border border-amber-100/70 bg-zinc-950/60 hover:bg-amber-400/25 text-amber-50 font-bold text-[10px] sm:text-[11px] tracking-wider uppercase transition-colors backdrop-blur-[2px]">
                Menu
              </button>
            </div>
          </header>
        )}

        {/* Compact Mobile Popover Slider when tapping HUD Volume % on narrow screens */}
        {gameState.status === 'PLAYING' &&
          showMobileVolumePop &&
          !isGameMenuOpen &&
          !isHowToPlayOpen && (
            <div className="sm:hidden absolute top-14 right-3 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-950/90 border border-amber-300/65 backdrop-blur-sm shadow-xl">
              <button
                type="button"
                onClick={(e) => {
                  toggleMusicMute();
                  e.currentTarget.blur();
                }}
                aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                className="text-amber-300">
                {musicMuted || musicVolume <= 0.005 ? (
                  <VolumeX size={15} />
                ) : (
                  <Volume2 size={15} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={musicMuted ? 0 : Math.round(musicVolume * 100)}
                onChange={(e) =>
                  handleMusicVolumeChange(Number(e.target.value) / 100)
                }
                aria-label="Music volume"
                className="w-28 h-1.5 accent-amber-300 cursor-pointer"
              />
              <span className="text-[10px] font-bold text-amber-100 w-7 text-right">
                {musicMuted ? '0%' : `${Math.round(musicVolume * 100)}%`}
              </span>
            </div>
          )}
        <Game
          key={gameKey}
          gameState={gameState}
          previewLevel={gameState.status === 'START' ? selectedLevel : undefined}
          tutorial={isTutorial}
          onTutorialStep={setTutorialStep}
          setGameState={setGameState}
          exitChat={exitChat}
          gameStateRef={gameStateRef}
          externalInputRef={sharedInputRef}
          touchRef={touchRef}
          isPaused={isGameMenuOpen || isHowToPlayOpen}
          assistOn={assistOn}
          difficulty={isTutorial ? 'squire' : difficulty}
          lightingMode={lightingMode}
          showTouchControls={showTouchControls}
          onHudUpdate={setHud}
          onBoutSummary={setBoutSummary}
        />

        {/* In-Duel Non-Blocking Overlays */}
        {gameState.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !isHowToPlayOpen && (
            <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
              {/* Directional Screen-Edge Block Flash (Desktop: Flashing Yellow Box w/ W/A/S/D; Mobile: Outer-Screen Glow + Flash Box) */}
              {showCueGlow && activeCue && hud.incomingLine && (
                <>
                  {/* Outer-edge directional glow band */}
                  {hud.incomingLine === 'overhead' && (
                    <div
                      className={`absolute inset-x-0 top-0 h-20 pointer-events-none ${
                        hud.isFeinting
                          ? 'bg-gradient-to-b from-fuchsia-500/80 via-amber-400/40 to-transparent'
                          : 'bg-gradient-to-b from-yellow-400/80 via-amber-400/30 to-transparent'
                      }`}
                      style={{opacity: flashIntensity}}
                    />
                  )}
                  {hud.incomingLine === 'rightFlank' && (
                    <div
                      className={`absolute inset-y-0 left-0 w-20 pointer-events-none ${
                        hud.isFeinting
                          ? 'bg-gradient-to-r from-fuchsia-500/80 via-amber-400/40 to-transparent'
                          : 'bg-gradient-to-r from-yellow-400/80 via-amber-400/30 to-transparent'
                      }`}
                      style={{opacity: flashIntensity}}
                    />
                  )}
                  {hud.incomingLine === 'leftFlank' && (
                    <div
                      className={`absolute inset-y-0 right-0 w-20 pointer-events-none ${
                        hud.isFeinting
                          ? 'bg-gradient-to-l from-fuchsia-500/80 via-amber-400/40 to-transparent'
                          : 'bg-gradient-to-l from-yellow-400/80 via-amber-400/30 to-transparent'
                      }`}
                      style={{opacity: flashIntensity}}
                    />
                  )}
                  {hud.incomingLine === 'thrust' && (
                    <div
                      className={`absolute inset-x-0 bottom-0 h-20 pointer-events-none ${
                        hud.isFeinting
                          ? 'bg-gradient-to-t from-fuchsia-500/80 via-amber-400/40 to-transparent'
                          : 'bg-gradient-to-t from-yellow-400/80 via-amber-500/35 to-transparent'
                      }`}
                      style={{opacity: flashIntensity}}
                    />
                  )}

                  {/* Flashing Yellow Directional Block Box placed directly at the block side */}
                  {showCueBox && (
                  <div
                    data-testid="block-flash-cue"
                    className={`absolute flex flex-col items-center justify-center rounded-xl border-2 px-3.5 py-2 shadow-2xl ${
                      hud.isFeinting
                        ? 'bg-yellow-300/95 border-fuchsia-500 text-slate-950'
                        : 'bg-yellow-300/95 border-amber-100 text-slate-950'
                    } ${
                      hud.incomingLine === 'overhead'
                        ? 'top-16 sm:top-20 left-1/2 -translate-x-1/2'
                        : hud.incomingLine === 'rightFlank'
                          ? 'left-4 sm:left-7 top-1/2 -translate-y-1/2'
                        : hud.incomingLine === 'leftFlank'
                          ? 'right-4 sm:right-7 top-1/2 -translate-y-1/2'
                          : showTouchControls
                            ? 'bottom-[180px] [@media(max-height:450px)]:bottom-[152px] left-1/2 -translate-x-1/2'
                            : 'bottom-6 left-1/2 -translate-x-1/2'
                    }`}
                    style={{
                      opacity: flashIntensity,
                      boxShadow: hud.isFeinting
                        ? '0 0 28px rgba(232, 121, 249, 0.9), 0 0 14px rgba(253, 224, 71, 0.95)'
                        : '0 0 28px rgba(250, 204, 21, 0.95)',
                    }}>
                    {hud.comboTotal > 1 && (
                      <span className="px-1.5 py-0.5 mb-0.5 rounded bg-rose-700 text-amber-100 text-[9px] font-black tracking-widest uppercase leading-none">
                        COMBO {hud.comboIndex}/{hud.comboTotal}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5 leading-none">
                      {!showTouchControls ? (
                        <span
                          className="text-2xl sm:text-3xl font-black tracking-tight"
                          style={{fontFamily: THEME.fontDisplay}}>
                          {activeCue.key}
                        </span>
                      ) : (
                        <span className="text-xl font-black leading-none">
                          {activeCue.arrow}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-black tracking-widest uppercase mt-0.5">
                      {hud.isFeinting ? 'FEINT!' : activeCue.shortLabel}
                    </span>
                    <div className="w-12 h-1.5 bg-slate-950/30 rounded-full overflow-hidden mt-1">
                      <div
                        className={`h-full ${
                          hud.isFeinting ? 'bg-fuchsia-700' : 'bg-slate-950'
                        }`}
                        style={{width: `${hud.cueProgress * 100}%`}}
                      />
                    </div>
                  </div>
                  )}
                </>
              )}

              {/* Brief Warm Orange-Gold Parry Hit-Stop Impact Flash */}
              {hud.impactFlash > 0.02 && (
                <div
                  className="absolute inset-0 pointer-events-none z-10"
                  style={{
                    opacity: hud.impactFlash * 0.48,
                    background:
                      'radial-gradient(circle at 52% 48%, rgba(255, 232, 165, 0.85) 0%, rgba(251, 146, 60, 0.35) 36%, rgba(0, 0, 0, 0) 75%)',
                  }}
                />
              )}

              {/* Amber-Steel Hit-Taken Peripheral Impact Flash */}
              {damageVignette > 0.01 && (
                <div
                  className="absolute inset-0 pointer-events-none z-10 transition-opacity"
                  style={{
                    opacity: damageVignette * 0.82,
                    background:
                      'radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.0) 44%, rgba(217, 119, 6, 0.44) 80%, rgba(146, 64, 14, 0.82) 100%)',
                    boxShadow: 'inset 0 0 65px rgba(251, 191, 36, 0.68)',
                  }}
                />
              )}

              {/* Theatrical 0.6s Slow-Motion Finisher Cinema Letterbox & Stamp */}
              {hud.isFinisherSlowMo && (
                <>
                  <div className="absolute inset-x-0 top-0 h-[6vh] bg-black/85 pointer-events-none transition-all duration-150" />
                  <div className="absolute inset-x-0 bottom-0 h-[6vh] bg-black/85 pointer-events-none transition-all duration-150" />
                  <div
                    className={`absolute inset-x-0 flex justify-center pointer-events-none ${
                      showTouchControls
                        ? 'bottom-[188px] [@media(max-height:450px)]:bottom-[156px]'
                        : 'bottom-[10vh]'
                    }`}>
                    <span
                      className="px-5 py-1 text-2xl sm:text-4xl font-black tracking-[0.28em] text-amber-200 uppercase"
                      style={{
                        fontFamily: THEME.fontDisplay,
                        textShadow:
                          '0 0 22px rgba(251, 191, 36, 0.9), 0 2px 10px rgba(0,0,0,0.95)',
                      }}>
                      TOUCHÉ!
                    </span>
                  </div>
                </>
              )}

              {/* Stagger Vignette */}
              {hud.isStaggered && (
                <div className="absolute inset-0 border-8 border-amber-500/75 bg-amber-950/20 animate-pulse pointer-events-none" />
              )}

              {/* Opening 1.2s "En Garde!" Duelist Salute & Taunt Banner */}
              {hud.phase === 'intro' && (
                <div
                  className={`absolute inset-x-0 flex justify-center px-4 pointer-events-none ${
                    showTouchControls
                      ? 'bottom-[188px] [@media(max-height:450px)]:bottom-[156px]'
                      : 'bottom-[13vh]'
                  }`}>
                  <div className="flex flex-col items-center gap-1 px-6 py-2.5 border-y-2 border-amber-300/85 bg-zinc-950/80 backdrop-blur-sm shadow-2xl max-w-lg">
                    <span
                      className="text-[10px] sm:text-xs font-black tracking-[0.26em] text-amber-300 uppercase"
                      style={{fontFamily: THEME.fontDisplay}}>
                      EN GARDE! · {hud.enemyName}
                    </span>
                    <span
                      className="text-sm sm:text-base italic text-amber-50 text-center leading-snug"
                      style={{fontFamily: THEME.fontBody}}>
                      &ldquo;{hud.introTaunt}&rdquo;
                    </span>
                    <div className="w-40 h-[3px] bg-zinc-800/90 overflow-hidden mt-0.5">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-100"
                        style={{width: `${(1 - hud.introProgress) * 100}%`}}
                      />
                    </div>
                    <span className="text-[9px] tracking-[0.18em] text-amber-200/65 uppercase mt-0.5">
                      {showTouchControls
                        ? 'Tap to skip'
                        : 'Press any key or click to skip'}
                    </span>
                  </div>
                </div>
              )}

              {/* Subtle Riposte Window, Phase II Callout & Minimalist Serif Combat Status */}
              <div className="absolute top-14 sm:top-16 inset-x-0 flex flex-col items-center gap-1 px-4">
                {hud.phase === 'phase2Intro' && hud.phase2BannerTitle && (
                  <div className="flex flex-col items-center gap-1 px-6 py-2.5 border-y-2 border-amber-300/90 bg-zinc-950/85 backdrop-blur-sm shadow-2xl max-w-md">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] sm:text-xs font-black tracking-[0.22em] text-rose-400 uppercase"
                        style={{fontFamily: THEME.fontDisplay}}>
                        {hud.enemyName} · PHASE II
                      </span>
                      {hud.phase2BannerBadge && (
                        <span className="px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase bg-amber-400/95 text-slate-950 rounded">
                          {hud.phase2BannerBadge}
                        </span>
                      )}
                    </div>
                    <span
                      className="text-sm sm:text-base font-black tracking-wider text-amber-200 uppercase text-center"
                      style={{fontFamily: THEME.fontDisplay}}>
                      {hud.phase2BannerTitle}
                    </span>
                    <span className="text-xs sm:text-sm italic text-amber-50/95 text-center">
                      &ldquo;{hud.phase2BannerCallout}&rdquo;
                    </span>
                  </div>
                )}

                {hud.phase === 'riposte' && (
                  <div className="flex flex-col items-center gap-0.5 px-3.5 py-1 border-y border-amber-200/80 bg-zinc-950/65 backdrop-blur-[2px]">
                    <span
                      className="text-[11px] font-bold tracking-[0.14em] text-amber-200 uppercase text-center"
                      style={{fontFamily: THEME.fontDisplay}}>
                      {hud.exposedZones.length > 0
                        ? showTouchControls
                          ? `EXPOSED: ${hud.exposedZones
                              .map((z) => ZONE_SHORT_LABEL[z] ?? z)
                              .join(' / ')} · TAP GOLD RING!`
                          : `EXPOSED: ${hud.exposedZones
                              .map((z) => ZONE_SHORT_LABEL[z] ?? z)
                              .join(' / ')} · CLICK CRIT OR [SPACE]`
                        : showTouchControls
                          ? 'RIPOSTE — TAP TARGET ZONE'
                          : 'RIPOSTE — CLICK ZONE OR PRESS [SPACE]'}
                    </span>
                    <div className="w-40 h-[4px] bg-zinc-900/90 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-200"
                        style={{width: `${hud.riposteRemaining * 100}%`}}
                      />
                    </div>
                  </div>
                )}

                {/* Phase II Signature Combo Pip Tracker (persists smoothly across hits & clash gaps) */}
                {hud.isPhase2 &&
                  hud.comboTotal > 1 &&
                  hud.phase !== 'phase2Intro' &&
                  !(showCueBox && hud.incomingLine === 'overhead') && (
                    <div className="flex items-center gap-2 px-3 py-0.5 rounded-full bg-rose-950/85 border border-amber-300/65 shadow-md">
                      <span
                        className="text-[9px] sm:text-[10px] font-black tracking-widest text-amber-200 uppercase"
                        style={{fontFamily: THEME.fontDisplay}}>
                        {hud.comboName || 'SIGNATURE COMBO'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {Array.from({length: hud.comboTotal}, (_, idx) => {
                          const completed =
                            hud.phase === 'windup'
                              ? idx < hud.comboIndex - 1
                              : idx < hud.comboIndex;
                          const current =
                            hud.phase === 'windup' &&
                            idx === hud.comboIndex - 1;
                          return (
                            <span
                              key={idx}
                              className={`inline-block w-2 h-2 rotate-45 border transition-all ${
                                completed
                                  ? 'bg-amber-300 border-yellow-100 scale-110 shadow-[0_0_6px_rgba(252,211,77,0.9)]'
                                  : current
                                    ? 'bg-rose-400 border-amber-200 animate-pulse scale-110'
                                    : 'bg-zinc-900/80 border-amber-200/40'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Minimalist Serif Feedback Line (hidden during intro, overhead top flash, or Phase II banner to avoid overlap) */}
                {!(showCueBox && hud.incomingLine === 'overhead') &&
                  hud.phase !== 'phase2Intro' &&
                  hud.phase !== 'intro' && (
                    <div
                      className="px-3 py-0.5 text-[11px] sm:text-xs font-semibold tracking-[0.12em] text-amber-100/90 text-center uppercase"
                      style={{
                        fontFamily: THEME.fontDisplay,
                        textShadow: '0 1px 6px rgba(0,0,0,0.95)',
                      }}>
                      {hud.feedbackText}
                    </div>
                  )}
              </div>

              {isTutorial && (
                <TutorialCard step={tutorialStep} touch={showTouchControls} />
              )}

              {/* Brief 5s Non-Blocking Hint (hidden while a directional block flash or opening salute is active) */}
              {!isTutorial && showBriefHint && !activeCue && hud.phase !== 'intro' && !showTouchControls && (
                <div className="absolute bottom-3 inset-x-0 flex justify-center">
                  <div className="px-3 py-1 rounded-full bg-slate-950/75 border border-slate-700/70 text-xs text-amber-100/90">
                    W / A / D / S to parry · Space for Quick Riposte · Click gold
                    ring for Crit
                  </div>
                </div>
              )}
              {!isTutorial && showBriefHint && !activeCue && hud.phase !== 'intro' && showTouchControls && (
                <div className="absolute bottom-[184px] [@media(max-height:450px)]:bottom-[156px] inset-x-0 flex justify-center px-4">
                  <div className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-amber-400/50 text-[11px] text-amber-100 text-center">
                    Swipe pad to parry · Tap foe zones to riposte
                  </div>
                </div>
              )}
            </div>
          )}

        {/* Mobile Bottom-Center 4-Way Guard Swipe Pad (outside Canvas) */}
        {showTouchControls &&
          gameState.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !isHowToPlayOpen && (
            <div className="absolute inset-0 z-30 pointer-events-none">
              <GuardSwipePad
                touch={touchRef}
                className="left-1/2 -translate-x-1/2 w-[156px] max-w-[calc(100%-64px)] h-[144px] [@media(max-height:450px)]:h-[120px] max-h-[42%] min-h-[116px]"
                style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}
              />
            </div>
          )}
      </div>

      {/* HEROIC LIVE-3D TITLE SCREEN (Sleek Left Side Panel on Landscape / Bottom Dock on Portrait) */}
      {gameState.status === 'START' && !autoStartPending && (() => {
        const previewDuelist = getDuelistByLevel(selectedLevel);
        const isSelectedLocked = selectedLevel > highestUnlockedLevel;
        const requiredPrevDuelist =
          selectedLevel > 1 ? getDuelistByLevel(selectedLevel - 1) : null;
        const nextUnlockedDuelist = getDuelistByLevel(highestUnlockedLevel);
        return (
          <div
            data-playground-modal="true"
            className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-end [@media(min-width:600px)_and_(orientation:landscape)]:flex-row [@media(min-width:600px)_and_(orientation:landscape)]:items-center [@media(min-width:600px)_and_(orientation:landscape)]:justify-start p-2.5 sm:p-4 md:p-6">
            {/* Subtle directional edge vignette that keeps the live 3D arena bright & crisp */}
            <div
              className="absolute inset-0 pointer-events-none [@media(min-width:600px)_and_(orientation:landscape)]:hidden"
              style={{
                background:
                  'linear-gradient(0deg, rgba(10,8,14,0.88) 0%, rgba(10,8,14,0.45) 42%, rgba(10,8,14,0.05) 75%, rgba(10,8,14,0.35) 100%)',
              }}
            />
            <div
              className="hidden [@media(min-width:600px)_and_(orientation:landscape)]:block absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(10,8,14,0.84) 0%, rgba(10,8,14,0.42) 34%, rgba(10,8,14,0.04) 58%, rgba(10,8,14,0.18) 100%)',
              }}
            />

            {/* Floating Live 3D Character & Arena Showcase Plaque (Top-Right on Landscape, Top-Center on Portrait) */}
            <div className="absolute top-3 inset-x-3 [@media(min-width:600px)_and_(orientation:landscape)]:inset-x-auto [@media(min-width:600px)_and_(orientation:landscape)]:top-5 [@media(min-width:600px)_and_(orientation:landscape)]:right-6 flex items-start justify-between [@media(min-width:600px)_and_(orientation:landscape)]:flex-col [@media(min-width:600px)_and_(orientation:landscape)]:items-end gap-1.5 pointer-events-none [@media(max-height:450px)]:hidden">
              <div className="flex flex-col [@media(min-width:600px)_and_(orientation:landscape)]:items-end bg-zinc-950/55 backdrop-blur-sm border-l-2 [@media(min-width:600px)_and_(orientation:landscape)]:border-l-0 [@media(min-width:600px)_and_(orientation:landscape)]:border-r-2 border-amber-300/80 px-3 py-1.5 shadow-lg max-w-[66%] md:max-w-xs">
                <span
                  className="text-[10px] font-bold tracking-[0.2em] text-amber-300/95 uppercase"
                  style={{fontFamily: THEME.fontDisplay}}>
                  BOUT {previewDuelist.level} · {previewDuelist.arenaName}
                </span>
                <span
                  className="text-base sm:text-xl font-black tracking-wide text-amber-50 leading-tight"
                  style={{
                    fontFamily: THEME.fontDisplay,
                    textShadow: '0 2px 8px rgba(0,0,0,0.9)',
                  }}>
                  {previewDuelist.name}
                </span>
                <span className="text-[11px] text-amber-100/85 [@media(min-width:600px)_and_(orientation:landscape)]:text-right leading-snug">
                  {previewDuelist.styleSummary}
                </span>
                <span className="text-[10px] font-bold tracking-wider text-rose-300/95 uppercase mt-0.5">
                  Phase II: {previewDuelist.phase2Title}
                </span>
                {isSelectedLocked && requiredPrevDuelist && (
                  <span className="mt-1 px-2 py-0.5 rounded bg-zinc-800/95 border border-zinc-500/80 text-[10px] font-black tracking-wider text-zinc-200 uppercase">
                    Locked · Defeat {requiredPrevDuelist.name} First
                  </span>
                )}
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5 px-2.5 py-1 border border-amber-200/60 bg-zinc-950/65 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={toggleMusicMute}
                    aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                    title={musicMuted ? 'Unmute music' : 'Mute music'}
                    className="text-amber-200 hover:text-white transition-colors">
                    {musicMuted || musicVolume <= 0.005 ? (
                      <VolumeX size={14} />
                    ) : (
                      <Volume2 size={14} />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={musicMuted ? 0 : Math.round(musicVolume * 100)}
                    onChange={(e) =>
                      handleMusicVolumeChange(Number(e.target.value) / 100)
                    }
                    aria-label="Music volume"
                    className="w-16 sm:w-20 h-1.5 accent-amber-300 cursor-pointer"
                  />
                  <span className="text-[10px] font-bold text-amber-100/90 w-7 text-right">
                    {musicMuted ? '0%' : `${Math.round(musicVolume * 100)}%`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={cycleLighting}
                  className="shrink-0 px-2.5 py-1 border border-amber-200/60 bg-zinc-950/65 hover:bg-amber-400/20 text-amber-100 text-[10px] sm:text-xs font-bold tracking-widest uppercase backdrop-blur-sm transition-colors"
                  style={{fontFamily: THEME.fontDisplay}}>
                  Light: {LIGHTING_PRESETS[lightingMode].label}
                </button>
              </div>
            </div>

            {/* Sleek Smoked-Glass Filigree Command Panel (Left Sidebar on Landscape, Bottom Dock on Portrait) */}
            <div className="relative z-10 pointer-events-auto w-full [@media(min-width:600px)_and_(orientation:landscape)]:w-[325px] md:w-[375px] lg:w-[396px] max-h-[54dvh] [@media(min-width:600px)_and_(orientation:landscape)]:max-h-[calc(100dvh-20px)] md:max-h-[calc(100dvh-32px)] [@media(max-height:450px)]:max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-[#120f18]/82 backdrop-blur-md border border-amber-400/65 rounded-xl p-3.5 sm:p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              {/* Brand Header */}
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-amber-300/90 [@media(max-height:450px)]:hidden">
                  <Shield size={14} />
                  <span className="text-[10px] font-bold tracking-[0.22em] uppercase">
                    First-Person Swashbuckler Duel
                  </span>
                </div>
                <h1
                  className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-none font-black text-amber-300 tracking-wider"
                  style={{
                    fontFamily: THEME.fontDisplay,
                    textShadow: '0 2px 12px rgba(245,196,81,0.3)',
                  }}>
                  SWASHBUCKLER
                </h1>
                <p className="text-xs text-amber-100/80 leading-snug hidden md:block [@media(max-height:450px)]:hidden">
                  Read enemy blades, time steel parries, strike exposed weak
                  points, and survive Phase II escalations.
                </p>
              </div>

              {/* Primary CTA + How To Play */}
              <div className="w-full grid grid-cols-12 gap-2">
                <button
                  ref={startBtnRef}
                  autoFocus
                  type="button"
                  disabled={isSelectedLocked}
                  onClick={() => {
                    if (isSelectedLocked) {
                      gameAudio.playErrorBuzz();
                      return;
                    }
                    gameAudio.playCrispClick();
                    startSelectedDuel();
                  }}
                  data-testid="start-button"
                  className={`col-span-8 min-h-[48px] px-3 py-2 rounded-lg font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-1.5 transition-colors shadow-lg ${
                    isSelectedLocked
                      ? 'bg-zinc-800/90 border border-zinc-600/80 text-zinc-400 cursor-not-allowed'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}>
                  {!isSelectedLocked && <Play size={16} />}
                  <span className="truncate">
                    {isSelectedLocked && requiredPrevDuelist
                      ? `LOCKED · BEAT ${requiredPrevDuelist.name.toUpperCase()}`
                      : `DUEL ${previewDuelist.name.toUpperCase()}`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="col-span-4 min-h-[48px] px-2 py-2 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-amber-400/45 text-amber-100 font-bold text-xs flex items-center justify-center gap-1 transition-colors">
                  <Info size={15} />
                  <span>GUIDE</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    startTutorial();
                  }}
                  data-testid="tutorial-button"
                  className="col-span-12 min-h-[40px] rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-amber-400/45 text-amber-100 font-bold text-xs tracking-wide">
                  TUTORIAL: LEARN THE MOVES
                </button>
              </div>

              {isSelectedLocked && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setSelectedLevel(highestUnlockedLevel);
                    setLightingPinnedByUser(false);
                    setLightingMode(nextUnlockedDuelist.defaultLighting);
                  }}
                  className="w-full py-1 px-2 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-[11px] font-bold text-amber-200 transition-colors">
                  Previewing locked bout · Select {nextUnlockedDuelist.name} (#
                  {highestUnlockedLevel}) to play
                </button>
              )}

              {/* Live 6-Opponent & Arena Showcase Selector (Locked levels greyed out, still previewable live) */}
              <div className="w-full flex flex-col gap-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300/90 px-0.5">
                  <span>Opponents &amp; Arenas</span>
                  <span className="text-amber-100/70 font-normal normal-case">
                    Tap any to view live
                  </span>
                </div>
                <div className="w-full grid grid-cols-3 md:grid-cols-2 gap-1.5">
                  {DUELIST_ROSTER.map((opp) => {
                    const active = selectedLevel === opp.level;
                    const isLocked = opp.level > highestUnlockedLevel;
                    const isWon =
                      opp.level < highestUnlockedLevel ||
                      (opp.level === TOTAL_LEVELS && wonFinalBout);
                    return (
                      <button
                        key={opp.id}
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          setSelectedLevel(opp.level);
                          setLightingPinnedByUser(false);
                          setLightingMode(opp.defaultLighting);
                        }}
                        className={`text-left rounded-lg border px-2 py-1.5 transition-all ${
                          isLocked
                            ? active
                              ? 'bg-zinc-800/85 border-zinc-400/80 text-zinc-300 grayscale opacity-85 shadow-md'
                              : 'bg-zinc-950/65 border-zinc-800/80 text-zinc-500 grayscale opacity-60 hover:opacity-80'
                            : active
                              ? 'bg-amber-400/20 border-amber-300 text-amber-50 shadow-md'
                              : 'bg-zinc-950/75 border-zinc-700/80 text-zinc-200 hover:border-amber-400/60 hover:text-amber-100'
                        }`}>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="text-[11px] font-black truncate"
                            style={{fontFamily: THEME.fontDisplay}}>
                            {opp.name}
                          </span>
                          {isLocked ? (
                            <span className="text-[8px] font-black tracking-wider uppercase px-1 py-0.5 rounded bg-zinc-800 text-zinc-400 shrink-0">
                              LOCKED
                            </span>
                          ) : isWon ? (
                            <span className="text-[8px] font-black tracking-wider uppercase px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shrink-0">
                              WON
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-amber-300/95 shrink-0">
                              #{opp.level}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-[10px] truncate ${
                            isLocked ? 'text-zinc-500' : 'text-amber-100/65'
                          }`}>
                          {opp.arenaName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty Selector (Clean header row + full-width wrapping description strip below) */}
              <div className="w-full flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300/90 px-0.5">
                  <span>Difficulty</span>
                  {difficultyPulse ? (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 text-[9px] font-black text-amber-200 tracking-wider animate-pulse">
                      DEFAULT
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-amber-200/75 normal-case tracking-normal">
                      {DIFFICULTY_PRESETS[difficulty].label} selected
                    </span>
                  )}
                </div>
                <div className="w-full grid grid-cols-3 gap-1.5">
                  {DIFFICULTY_ORDER.map((mode) => {
                    const active = difficulty === mode;
                    const cleared = clearedTiers[mode];
                    const shouldPulse = active && difficultyPulse;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => selectTitleDifficulty(mode)}
                        className={`relative py-1.5 px-1.5 rounded-lg border text-[11px] font-black tracking-wide transition-all flex items-center justify-center gap-1 ${
                          active
                            ? shouldPulse
                              ? 'bg-gradient-to-r from-amber-400/35 via-yellow-300/30 to-amber-500/35 border-amber-300 text-amber-100 shadow-lg ring-2 ring-amber-300/80 animate-pulse'
                              : 'bg-amber-400/25 border-amber-300 text-amber-100 shadow'
                            : cleared
                              ? 'bg-amber-950/45 border-amber-400/60 text-amber-200 hover:border-amber-300'
                              : 'bg-zinc-950/70 border-zinc-700/80 text-zinc-300 hover:border-amber-400/50'
                        }`}
                        style={{fontFamily: THEME.fontDisplay}}>
                        {cleared && (
                          <span
                            className="text-yellow-300 text-[11px] leading-none"
                            title={`${DIFFICULTY_PRESETS[mode].label} Conquered`}>
                            ★
                          </span>
                        )}
                        <span className="truncate">
                          {DIFFICULTY_PRESETS[mode].label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="[@media(max-height:450px)]:hidden w-full rounded-md bg-zinc-950/60 border border-amber-300/25 px-2.5 py-1 text-[11px] text-amber-100/85 leading-snug text-center">
                  {DIFFICULTY_PRESETS[difficulty].desc}
                </p>
              </div>

              {/* Concise Controls Reference (hidden on short landscape & mobile portrait to maximize 3D view) */}
              <div className="hidden md:block [@media(max-height:450px)]:hidden w-full bg-zinc-950/65 border border-zinc-700/70 rounded-lg px-2.5 py-2 text-[11px] text-zinc-200 space-y-0.5">
                <div>
                  <span className="font-bold text-amber-300">Guard:</span>{' '}
                  {isMobile
                    ? 'Bottom-center 4-way swipe'
                    : 'W (High) · A (Left) · D (Right) · S (Back)'}
                </div>
                <div>
                  <span className="font-bold text-amber-300">Riposte:</span>{' '}
                  {isMobile
                    ? 'Tap glowing gold weak point'
                    : 'Space (Quick) · Click gold bullseye (Crit!)'}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PAUSE / GAME MENU OVERLAY */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#14111c] border-2 border-amber-500/80 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300 [@media(max-height:450px)]:hidden">
              <Settings size={18} />
              <span className="text-xs font-bold tracking-widest uppercase">
                Bout Paused
              </span>
            </div>

            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-amber-400 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              GAME MENU
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              ref={resumeBtnRef}
              autoFocus
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              data-testid="resume-button"
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-colors">
              <Play size={18} />
              RESUME
            </button>

            {/* Streamlined 2-column Pause Grid (3 balanced rows — no duplicate Music button) */}
            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  if (isTutorial) {
                    startTutorial();
                    return;
                  }
                  startRun(
                    gameStateRef.current.level,
                    levelStartScoreRef.current,
                  );
                }}
                className="min-h-[46px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                <RotateCw size={15} />
                Try Level Again
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  setIsHowToPlayOpen(false);
                  if (isTutorial) {
                    leaveTutorial();
                    return;
                  }
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[46px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                Quit to Menu
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  setSfxMuted(nextMuted);
                  if (!nextMuted) gameAudio.playCrispClick();
                }}
                className="min-h-[46px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                SFX: {sfxMuted ? 'Off' : 'On'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => !prev);
                }}
                className="min-h-[46px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                <Zap size={15} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>

              {/* Read-only: difficulty is locked for the bout; change it from the menu */}
              <div className="min-h-[46px] px-2.5 py-2 rounded-lg bg-amber-950/40 border border-amber-500/30 text-amber-200/80 font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center">
                Mode: {DIFFICULTY_PRESETS[difficulty].label}
              </div>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[46px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm flex items-center justify-center gap-1.5">
                <Info size={15} />
                How to Play
              </button>
            </div>

            {/* Unified Music Volume/Mute Bar + Live Arena Lighting Toggle */}
            <div className="w-full flex items-center gap-2">
              <div className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80">
                <button
                  type="button"
                  onClick={toggleMusicMute}
                  aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                  title={musicMuted ? 'Unmute music' : 'Mute music'}
                  className="text-amber-300 hover:text-amber-200 transition-colors shrink-0">
                  {musicMuted || musicVolume <= 0.005 ? (
                    <VolumeX size={16} />
                  ) : (
                    <Volume2 size={16} />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={musicMuted ? 0 : Math.round(musicVolume * 100)}
                  onChange={(e) =>
                    handleMusicVolumeChange(Number(e.target.value) / 100)
                  }
                  aria-label="Music volume"
                  className="flex-1 min-w-[60px] h-1.5 accent-amber-400 cursor-pointer"
                />
                <span className="text-xs font-bold text-amber-200 w-8 text-right shrink-0">
                  {musicMuted ? '0%' : `${Math.round(musicVolume * 100)}%`}
                </span>
              </div>

              <button
                type="button"
                onClick={cycleLighting}
                className="shrink-0 min-h-[40px] px-3 py-2 rounded-lg bg-amber-950/70 hover:bg-amber-900/70 border border-amber-500/50 text-amber-200 font-bold text-xs tracking-wide">
                Light: {LIGHTING_PRESETS[lightingMode].label}
              </button>
            </div>

            <p className="[@media(max-height:450px)]:hidden w-full text-[11px] text-amber-100/75 text-center leading-snug px-1">
              <strong className="text-amber-300">
                {DIFFICULTY_PRESETS[difficulty].label}:
              </strong>{' '}
              {DIFFICULTY_PRESETS[difficulty].desc}
            </p>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY (zIndex 1001, solid opaque container, returns to caller) */}
      {isHowToPlayOpen && (
        <div
          className="fixed inset-0 z-[1001] overflow-y-auto touch-auto"
          style={{backgroundColor: 'rgba(0, 0, 0, 0.9)'}}>
          <div className="min-h-full flex flex-col items-center p-4">
            <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#14111c] border-2 border-amber-500/80 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <h2
                className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-amber-400 text-center"
                style={{fontFamily: THEME.fontDisplay}}>
                SWASHBUCKLER MANUAL
              </h2>

              <div className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs sm:text-sm text-slate-200 space-y-2">
                <div>
                  <strong className="text-amber-300">1. Four Guards:</strong>{' '}
                  Read each attack as it winds up. Squire shows the key to
                  press, Musketeer only a glow on the threatened side, and
                  Grandmaster nothing but the blade (Assist restores the
                  prompt). Use{' '}
                  <span className="text-amber-200 font-bold">
                    W / Up Swipe
                  </span>{' '}
                  vs high strikes,{' '}
                  <span className="text-amber-200 font-bold">
                    A / Left Swipe
                  </span>{' '}
                  vs right-flank sweeps,{' '}
                  <span className="text-amber-200 font-bold">
                    D / Right Swipe
                  </span>{' '}
                  vs left-flank sweeps, and{' '}
                  <span className="text-amber-200 font-bold">
                    S / Down Swipe
                  </span>{' '}
                  to Step Back from straight lunges.
                </div>
                <div>
                  <strong className="text-amber-300">
                    2. Breath, Parries &amp; Stagger:
                  </strong>{' '}
                  Timed parries restore Breath, and staying above 75% Breath
                  grants{' '}
                  <span className="text-emerald-300 font-bold">
                    +15% Composed Riposte touché
                  </span>
                  ! Holding guard early, reckless pokes, Step-Backs, or switching
                  guards mid-swing drains Breath—exhausting it{' '}
                  <span className="text-amber-300 font-bold">staggers</span>{' '}
                  you open to a clean touché.
                </div>
                <div>
                  <strong className="text-amber-300">
                    3. Exposed Fencing Lines &amp; Quick Riposte:
                  </strong>{' '}
                  After a parry, press{' '}
                  <span className="text-amber-200 font-bold">Space</span> on
                  laptop/desktop for a fast Quick Riposte, or click/tap the{' '}
                  <span className="text-amber-200 font-bold">
                    glowing golden bullseye target
                  </span>{' '}
                  (High → Center Line, Flanks → Opposite Flank, Step Back → High
                  Line) for +45% Critical Riposte touché!
                </div>
                <div>
                  <strong className="text-amber-300">
                    4. Phase II Signature Escalations (40% Fortitude):
                  </strong>{' '}
                  At 40% Fortitude, each rival delivers a flourish and signature
                  combo—Sir Aldric&apos;s 2-hit Heavy Overhead Chain,
                  Isolde&apos;s Rapid Double-Feint, Vane&apos;s Rolling-Wave
                  Flurry, Lafcadio&apos;s Scholar&apos;s Thesis, Kael&apos;s
                  Frost Tempest, or Kyron&apos;s 3-Strike Plasma Combo!
                </div>
              </div>

              <button
                autoFocus
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(false);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition-colors">
                BACK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TUTORIAL COMPLETE OVERLAY */}
      {tutorialDone && gameState.status === 'PLAYING' && !isGameMenuOpen && (
        <MenuOverlay tone="victory" zIndex={40}>
          <div className="w-full max-w-sm flex flex-col items-center bg-[#14111c] border-2 border-emerald-400/80 rounded-xl p-5 gap-3 shadow-2xl">
            <h2
              className="text-2xl font-black text-emerald-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              TRAINING COMPLETE
            </h2>
            <p className="text-sm text-amber-100/85 text-center">
              You can guard, riposte, read a feint and manage your Breath.
            </p>
            <button
              autoFocus
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                startRun(1, 0);
              }}
              className="w-full min-h-[48px] rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black">
              DUEL SIR ALDRIC
            </button>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                leaveTutorial();
              }}
              className="w-full min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold">
              MAIN MENU
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* BOUT COMPLETE TRANSITION OVERLAY */}
      {gameState.status === 'LEVEL_COMPLETE' && (
        <MenuOverlay tone="victory" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#14111c] border-2 border-emerald-400/80 rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <Trophy
              size={24}
              className="text-amber-400 [@media(max-height:450px)]:hidden"
            />
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-emerald-300 text-center"
              style={{fontFamily: THEME.fontDisplay}}>
              {getDuelistByLevel(gameState.level).name.toUpperCase()} BESTED!
            </h2>
            <MatchScorecard
              summary={boutSummary}
              totalScore={gameState.score}
            />
            <p className="text-xs sm:text-sm text-amber-100/85 text-center [@media(max-height:450px)]:hidden">
              Next awaits{' '}
              <strong className="text-amber-200">
                {getDuelistByLevel(gameState.level + 1).name}
              </strong>{' '}
              in {getDuelistByLevel(gameState.level + 1).arenaName}.
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                autoFocus
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  startRun(gameState.level + 1, gameStateRef.current.score);
                }}
                data-testid="start-button"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-colors">
                <Play size={18} />
                NEXT: {getDuelistByLevel(gameState.level + 1).name.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  const nextLevel = Math.min(TOTAL_LEVELS, gameState.level + 1);
                  carryScoreRef.current = true;
                  setSelectedLevel(nextLevel);
                  setLightingPinnedByUser(false);
                  setLightingMode(getDuelistByLevel(nextLevel).defaultLighting);
                  setGameState((prev) => ({
                    ...prev,
                    level: nextLevel,
                    status: 'START',
                  }));
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors">
                SELECT OPPONENT
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* GAME OVER OVERLAY (Tiered Fallback Stakes: Squire = Rematch, Musketeer = -1, Grandmaster = Reset) */}
      {gameState.status === 'GAME_OVER' && (() => {
        const curOpponent = getDuelistByLevel(gameState.level);
        let retryLabel = `REMATCH ${curOpponent.name.toUpperCase()}`;
        let retryRuleSubtext =
          'Squire Mode: Retry the same bout without losing ladder progress.';

        if (difficulty === 'musketeer') {
          if (gameState.level > 1) {
            const fallbackOpponent = getDuelistByLevel(gameState.level - 1);
            retryLabel = `FALL BACK TO ${fallbackOpponent.name.toUpperCase()}`;
            retryRuleSubtext = `Musketeer Stakes: Outdueled — step back one rung to Bout #${gameState.level - 1}.`;
          } else {
            retryLabel = 'REMATCH SIR ALDRIC';
            retryRuleSubtext =
              'Musketeer Stakes: Step back to first challenger.';
          }
        } else if (difficulty === 'grandmaster') {
          retryLabel = 'GANTLET RESTART (SIR ALDRIC)';
          retryRuleSubtext =
            'Grandmaster Gantlet: Defeat resets the gantlet back to Bout #1.';
        }

        return (
          <MenuOverlay tone="danger" zIndex={40}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#14111c] border-2 border-rose-500/80 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <span
                className="px-2.5 py-0.5 rounded-full border border-rose-400/50 bg-rose-950/40 text-[10px] font-black tracking-widest text-rose-300 uppercase"
                style={{fontFamily: THEME.fontDisplay}}>
                {DIFFICULTY_PRESETS[difficulty].label} Stakes
              </span>

              <h2
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-black text-rose-400 text-center"
                style={{fontFamily: THEME.fontDisplay}}>
                OUTDUELED
              </h2>

              <p className="text-sm text-rose-100/90 text-center">
                Outdueled by{' '}
                <strong className="text-amber-200">{curOpponent.name}</strong>{' '}
                in {curOpponent.arenaName} · {gameState.score} pts
              </p>

              <p className="text-xs text-rose-200/75 text-center leading-snug px-2 [@media(max-height:450px)]:hidden">
                {retryRuleSubtext}
              </p>

              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                <button
                  autoFocus
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    handleDefeatRetry();
                  }}
                  data-testid="start-button"
                  className="w-full min-h-[48px] px-3 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 transition-colors shadow-lg">
                  <RotateCw size={17} />
                  <span className="truncate">{retryLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    const menuLevel =
                      difficulty === 'grandmaster'
                        ? 1
                        : difficulty === 'musketeer'
                          ? Math.max(1, gameState.level - 1)
                          : gameState.level;
                    setSelectedLevel(menuLevel);
                    setLightingPinnedByUser(false);
                    setLightingMode(getDuelistByLevel(menuLevel).defaultLighting);
                    setGameState((prev) => ({...prev, status: 'START'}));
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-base sm:text-lg flex items-center justify-center gap-2 transition-colors">
                  MAIN MENU
                </button>
              </div>
            </div>
          </MenuOverlay>
        );
      })()}

      {/* TIERED GRAND VICTORY OVERLAY (Squire / Musketeer / Grandmaster Fanfare & Celebration) */}
      {gameState.status === 'VICTORY' && (() => {
        const tier = VICTORY_TIER_CONFIG[difficulty];
        const nextDifficulty: DifficultyMode | null =
          difficulty === 'squire'
            ? 'musketeer'
            : difficulty === 'musketeer'
              ? 'grandmaster'
              : null;

        return (
          <MenuOverlay tone="victory" zIndex={40}>
            <VictoryCelebrationBackdrop
              difficulty={difficulty}
              burstTrigger={victoryFanfareNonce}
            />
            <div
              className={`relative z-10 w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#14111c]/92 border-2 ${tier.borderClass} rounded-xl p-4 sm:p-5 [@media(max-height:450px)]:p-3 gap-2.5 [@media(max-height:450px)]:gap-1.5 shadow-2xl`}
              style={{boxShadow: tier.glowShadow}}>
                {/* Difficulty Tier Crown Emblem & Replay Fanfare Trigger */}
                <div className="w-full flex items-center justify-between gap-2 [@media(max-height:450px)]:hidden">
                  <span
                    className={`px-2.5 py-1 rounded-full border text-[10px] font-black tracking-[0.2em] uppercase ${tier.badgeClass}`}
                    style={{fontFamily: THEME.fontDisplay}}>
                    ★ {tier.badge} ★
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      fanfareForcePlayRef.current = true;
                      setVictoryFanfareNonce((n) => n + 1);
                    }}
                    className="px-2 py-1 rounded-md bg-zinc-900/90 hover:bg-zinc-800 border border-amber-400/45 text-amber-200 text-[10px] font-bold flex items-center gap-1 transition-colors"
                    title="Replay victory fanfare & fireworks">
                    <Volume2 size={12} />
                    <span>Fanfare</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 [@media(max-height:450px)]:hidden">
                  <Trophy
                    size={difficulty === 'grandmaster' ? 32 : 26}
                    className={
                      difficulty === 'grandmaster'
                        ? 'text-yellow-300 animate-bounce'
                        : difficulty === 'musketeer'
                          ? 'text-amber-400'
                          : 'text-sky-300'
                    }
                  />
                  {difficulty === 'grandmaster' && (
                    <span className="text-xs font-black tracking-[0.25em] text-emerald-300 uppercase">
                      GRANDMASTER CLEARED
                    </span>
                  )}
                </div>

                <h2
                  className={`text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl leading-tight font-black text-center ${tier.headlineClass}`}
                  style={{fontFamily: THEME.fontDisplay}}>
                  {tier.headline}
                </h2>

                <MatchScorecard
                  summary={boutSummary}
                  totalScore={gameState.score}
                />

                <div className="flex flex-col items-center gap-0.5 text-center [@media(max-height:450px)]:hidden">
                  <p className="text-xs sm:text-sm text-amber-50/90">
                    {tier.subline}
                  </p>
                  <p className="text-[11px] font-semibold text-amber-300/85">
                    {tier.challengePrompt}
                  </p>
                </div>

                {/* One-Click Next-Difficulty Escalation CTA (Squire -> Musketeer -> Grandmaster) */}
                {nextDifficulty ? (
                  <div className="w-full flex flex-col gap-2 [@media(max-height:450px)]:gap-1.5">
                    <button
                      autoFocus
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        setDifficulty(nextDifficulty);
                        resetGame();
                      }}
                      data-testid="start-button"
                      className={`w-full min-h-[48px] [@media(max-height:450px)]:min-h-[40px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-lg font-black text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 transition-colors shadow-lg ${
                        nextDifficulty === 'grandmaster'
                          ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 hover:brightness-110 text-slate-950'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}>
                      <Play size={18} />
                      CHALLENGE{' '}
                      {DIFFICULTY_PRESETS[nextDifficulty].label.toUpperCase()}
                    </button>
                    <div className="w-full grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          resetGame();
                        }}
                        className="w-full min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                        <RotateCw size={15} />
                        PLAY AGAIN
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          gameAudio.playCrispClick();
                          returnToMenuAfterVictory();
                        }}
                        className="w-full min-h-[44px] [@media(max-height:450px)]:min-h-[38px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors">
                        MAIN MENU
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                    <button
                      autoFocus
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        resetGame();
                      }}
                      data-testid="start-button"
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-lg font-black text-base sm:text-lg flex items-center justify-center gap-2 transition-colors bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 hover:brightness-110 text-slate-950 shadow-lg">
                      <RotateCw size={18} />
                      PLAY AGAIN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        returnToMenuAfterVictory();
                      }}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-100 font-bold text-base sm:text-lg flex items-center justify-center gap-2 transition-colors">
                      MAIN MENU
                    </button>
                  </div>
                )}
              </div>
          </MenuOverlay>
        );
      })()}
    </div>
  );
}
