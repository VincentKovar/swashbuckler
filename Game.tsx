// tslint:disable
/* eslint-disable */
import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Html} from '@react-three/drei';
import {
  Bloom,
  EffectComposer,
  N8AO,
  SMAA,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import {Physics} from '@react-three/rapier';
import {ToneMappingMode} from 'postprocessing';
import type {MutableRefObject} from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {ArenaEnvironment, DustMotes} from './Arenas';
import {
  BladeRibbonTrail,
  type BladeTrackAnchors,
  TRAIL_PALETTES,
} from './BladeRibbonTrail';
import {
  DIFFICULTY_PRESETS,
  DUELIST_ROSTER,
  getConfig,
  getDuelistByLevel,
  LIGHTING_PRESETS,
} from './constants';
import {
  DuelistOpponent,
  PlayerViewmodel,
  ZONE_META,
} from './DuelistModels';
import {
  FloatingDamageLayer,
  type FloatingDamageSystemHandle,
} from './FloatingDamageNumber';
import {InputSnapshot, useInput} from './input';
import {loadCloisterEnvironment} from './artMaterials';
import {createReflectiveEnvTexture} from './PbrMaterials';
import {getShipDeckMotion} from './PirateShipHighPoly';
import type {KnightJointRefs} from './SirAldricHighPoly';
import type {TouchState} from './TouchControls';
import {TUTORIAL_STEPS} from './tutorial';
import type {
  ArenaType,
  AttackLine,
  BodyZone,
  BoutSummary,
  DifficultyMode,
  DuelHudState,
  DuelistRankLetter,
  DuelPhase,
  GuardDirection,
  LightingMode,
} from './types';
import {gameAudio, type GameState} from './utils/helper';

// ============================================================================
// Pre-allocated GC-safe temporaries (NEVER allocate inside useFrame)
// ============================================================================
const _tmpVec = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpQuat = new THREE.Quaternion();
const _tmpMatrix = new THREE.Matrix4();

const SPARK_COUNT = 96;

const LINE_TO_GUARD: Record<AttackLine, GuardDirection> = {
  overhead: 'high',
  rightFlank: 'left',
  leftFlank: 'right',
  thrust: 'back',
};

/**
 * Tactical parry-to-weak-point mapping:
 * How you parry opens a specific exposed line on the opponent for a Critical Riposte!
 * - Overhead (W) -> Chest wide open
 * - Right Flank (A) -> Opponent's opposite right side (R. Shoulder / R. Hip)
 * - Left Flank (D) -> Opponent's opposite left side (L. Shoulder / L. Hip)
 * - Chest Thrust (S Step Back) -> Lunging Head wide open
 */
const LINE_EXPOSED_ZONES: Record<AttackLine, BodyZone[]> = {
  overhead: ['chest'],
  rightFlank: ['rightShoulder', 'rightHip'],
  leftFlank: ['leftShoulder', 'leftHip'],
  thrust: ['head'],
};

interface SparkParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface SceneProps {
  gameState: GameState;
  previewLevel?: number;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  inputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  exitChat: (payload: Record<string, unknown>) => Promise<void>;
  gameStateRef: MutableRefObject<GameState>;
  isPaused: boolean;
  assistOn: boolean;
  difficulty: DifficultyMode;
  lightingMode: LightingMode;
  showTouchControls: boolean;
  onHudUpdate: (hud: DuelHudState) => void;
  onBoutSummary?: (summary: BoutSummary) => void;
  /** Guided lessons: no damage, score or progress. */
  tutorial?: boolean;
  onTutorialStep?: (step: number) => void;
}

function Scene({
  gameState,
  previewLevel,
  setGameState,
  inputRef,
  touchRef,
  exitChat,
  gameStateRef,
  isPaused,
  assistOn,
  difficulty,
  lightingMode,
  showTouchControls,
  onHudUpdate,
  onBoutSummary,
  tutorial = false,
  onTutorialStep,
}: SceneProps) {
  const {camera, size, scene, gl} = useThree();
  const level =
    gameState.status === 'START' && previewLevel
      ? previewLevel
      : tutorial
        ? 1
        : (gameState.level ?? 1);
  const duelist = getDuelistByLevel(level);
  const diffProfile = DIFFICULTY_PRESETS[difficulty];
  const isFinalBout = level >= DUELIST_ROSTER.length;
  const profile = LIGHTING_PRESETS[lightingMode];
  const light = arenaLight(duelist.arenaType, lightingMode);

  const opponentRef = useRef<THREE.Group | null>(null);
  const swordArmRef = useRef<THREE.Group | null>(null);
  const torsoRef = useRef<THREE.Group | null>(null);
  const knightJointsRef = useRef<KnightJointRefs>({
    upperTorso: null,
    head: null,
    plume: null,
    swordElbow: null,
    swordWrist: null,
    offShoulder: null,
    offElbow: null,
    bladeBase: null,
    bladeTip: null,
  });
  const enemyBladeAnchorsRef = useRef<BladeTrackAnchors>({
    base: null,
    tip: null,
  });
  const playerBladeAnchorsRef = useRef<BladeTrackAnchors>({
    base: null,
    tip: null,
  });
  const enemyTrailDriveRef = useRef(0);
  const playerTrailDriveRef = useRef(0);
  const enemyFeintTrailRef = useRef(false);
  const playerGuardFlashTimerRef = useRef(0);
  const timeScaleRef = useRef(1);
  const saluteProgressRef = useRef(0);
  const showcaseSwitchFlashRef = useRef(0);
  const prevShowcaseLevelRef = useRef(level);
  const sparksMeshRef = useRef<THREE.InstancedMesh>(null);
  const clashLightRef = useRef<THREE.PointLight>(null);
  const clashFlashMeshRef = useRef<THREE.Mesh>(null);
  const baseFovRef = useRef(getConfig('fov'));
  const shipRollRef = useRef(0);

  const guardRef = useRef<GuardDirection>('none');
  const guardKeyStackRef = useRef<GuardDirection[]>([]);
  const prevGuardPressedRef = useRef<Record<Exclude<GuardDirection, 'none'>, boolean>>({
    high: false,
    left: false,
    right: false,
    back: false,
  });
  const tapGuardHoldRef = useRef<{dir: GuardDirection; timer: number}>({
    dir: 'none',
    timer: 0,
  });
  const staggeredRef = useRef(false);
  const riposteStrikeRef = useRef({
    active: false,
    timer: 0,
    duration: 0.24,
    zone: 'chest' as BodyZone,
  });

  const [canRiposteVisual, setCanRiposteVisual] = useState(false);
  const [exposedZonesVisual, setExposedZonesVisual] = useState<BodyZone[]>([]);
  const [isPhase2Visual, setIsPhase2Visual] = useState(false);
  const floatingDamageRef = useRef<FloatingDamageSystemHandle | null>(null);

  // Pre-allocated spark particle pool
  const sparksRef = useRef<SparkParticle[]>(
    Array.from({length: SPARK_COUNT}, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.4,
      color: new THREE.Color('#fde047'),
    })),
  );

  const spawnSparks = useCallback(
    (origin: [number, number, number], count: number, brightParry: boolean) => {
      let spawned = 0;
      const pool = sparksRef.current;
      for (let i = 0; i < pool.length && spawned < count; i++) {
        if (!pool[i].active) {
          pool[i].active = true;
          pool[i].pos.set(
            origin[0] + (Math.random() - 0.5) * 0.08,
            origin[1] + (Math.random() - 0.5) * 0.08,
            origin[2] + (Math.random() - 0.5) * 0.08,
          );
          const spread = brightParry ? 6.6 : 4.2;
          pool[i].vel.set(
            (Math.random() - 0.5) * spread,
            (brightParry ? 1.6 : 0.8) + Math.random() * (brightParry ? 4.4 : 2.2),
            (Math.random() - 0.5) * spread * 0.85,
          );
          pool[i].life = 0;
          pool[i].maxLife = brightParry
            ? 0.44 + Math.random() * 0.42
            : 0.22 + Math.random() * 0.22;
          if (duelist.usePlasmaBlades) {
            if (brightParry) {
              pool[i].color.setRGB(
                Math.random() > 0.45 ? 3.0 : 0.6,
                Math.random() > 0.45 ? 2.4 : 2.9,
                0.5,
              );
            } else {
              pool[i].color.setRGB(1.1, 2.0, 1.2);
            }
          } else if (brightParry) {
            // Cascading bright orange-gold HDR metallic sparks (white-gold core -> amber -> ember orange)
            const roll = Math.random();
            if (roll < 0.28) {
              pool[i].color.setRGB(3.2, 2.7, 1.5);
            } else if (roll < 0.68) {
              pool[i].color.setRGB(3.0, 1.85, 0.35);
            } else {
              pool[i].color.setRGB(2.8, 1.05, 0.15);
            }
          } else {
            pool[i].color.setRGB(1.9, 1.35, 0.75);
          }
          spawned++;
        }
      }
    },
    [duelist.usePlasmaBlades],
  );

  // Combat state machine ref
  const combatRef = useRef({
    playerHealth: getConfig('playerMaxHealth'),
    playerMaxHealth: getConfig('playerMaxHealth'),
    playerBreath: getConfig('playerMaxBreath'),
    playerMaxBreath: getConfig('playerMaxBreath'),
    breathRegenPauseTimer: 0,
    enemyHealth: duelist.maxHealth,
    enemyMaxHealth: duelist.maxHealth,
    phase: 'intro' as DuelPhase,
    phaseTimer: 1.2,
    introDuration: 1.2,
    introElapsed: 0,
    introSfxPlayed: false,
    rallyCount: 0,
    rallyMultiplier: 1,
    // Bout mastery scorecard stats
    totalDefenses: 0,
    successfulParries: 0,
    hitsTaken: 0,
    longestRallyCount: 0,
    longestRallyMult: 1,
    criticalRipostes: 0,
    activeGuard: 'none' as GuardDirection,
    guardEnteredAt: -10,
    guardAge: 0,
    cueStartedAt: 0,
    latchedGuard: 'none' as GuardDirection,
    latchedAt: -10,
    incomingLine: null as AttackLine | null,
    exposedZones: [] as BodyZone[],
    phase2Triggered: false,
    comboQueue: [] as AttackLine[],
    comboIndex: 0,
    comboTotal: 0,
    comboFinisherOpen: false,
    windupDuration: getConfig('windupDuration'),
    windupElapsed: 0,
    hasFeint: false,
    feintTriggered: false,
    feintTargetLine: null as AttackLine | null,
    swingSfxPlayed: false,
    riposteRemaining: 0,
    riposteMax: getConfig('riposteWindow'),
    staggerTimer: 0,
    staggerPunishDelivered: false,
    cameraShake: 0,
    blockShakeTimer: 0,
    hitStopTimer: 0,
    clashFlashTimer: 0,
    clashFlashPos: [0.08, 1.4, -0.42] as [number, number, number],
    finisherSlowMo: 0,
    finisherZone: 'chest' as BodyZone,
    finisherFanfarePlayed: false,
    finisherZoom: 0,
    fovPunch: 0,
    currentFovOffset: 0,
    cameraLungeZ: 0,
    stepBackOffsetZ: 0,
    strikeCooldown: 0,
    consecutiveNeutralPokes: 0,
    defendedZone: 'chest' as BodyZone,
    counterAfterHit: false,
    lastAttackLine: null as AttackLine | null,
    hitFlinchTimer: 0,
    hitFlinchZone: null as BodyZone | null,
    feedbackText: `EN GARDE, ${duelist.name.toUpperCase()}!`,
    feedbackTone: 'gold' as 'gold' | 'emerald' | 'crimson' | 'slate',
    feedbackId: 1,
    clockSeconds: 0,
    hudSyncTimer: 0,
    finished: false,
    tutorialStep: 0,
    tutorialBreathSpent: false,
  });

  // Sync Scene lighting, fog & procedural PBR reflection env map
  useEffect(() => {
    const bgHex =
      duelist.arenaType === 'station' && lightingMode !== 'noon'
        ? '#050814'
        : profile.skyColor;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, profile.fogNear, profile.fogFar);
    gl.toneMappingExposure = profile.exposure * light.exposure;

    const envTex = createReflectiveEnvTexture(lightingMode);
    scene.environment = envTex;
    if (duelist.arenaType !== 'courtyard') {
      scene.environmentIntensity = light.reflections;
    }
    let cancelled = false;
    if (duelist.arenaType === 'courtyard') {
      // The painted map stands in until the photographed cloister has loaded.
      loadCloisterEnvironment()
        .then((cloister) => {
          if (cancelled) return;
          scene.environment = cloister;
          scene.environmentIntensity = light.reflections;
        })
        .catch((err) => console.warn('Courtyard reflections unavailable', err));
    }
    return () => {
      cancelled = true;
      scene.environment = null;
      scene.environmentIntensity = 1;
      envTex.dispose();
    };
  }, [duelist.arenaType, lightingMode, profile, light, scene, gl]);

  // Responsive portrait camera FOV adaptation (stores responsive base FOV for dynamic lunge punch)
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const baseFov = getConfig('fov');
      const aspect = size.width / Math.max(1, size.height);
      const responsiveFov =
        aspect < 1
          ? Math.min(82, baseFov / Math.pow(Math.max(aspect, 0.45), 0.45))
          : baseFov;
      baseFovRef.current = responsiveFov;
      camera.fov = responsiveFov + combatRef.current.currentFovOffset;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

  const emitHud = useCallback(
    (forceRiposteSync = false) => {
      const c = combatRef.current;
      if (forceRiposteSync) {
        setCanRiposteVisual(c.phase === 'riposte');
        setExposedZonesVisual(c.phase === 'riposte' ? [...c.exposedZones] : []);
        setIsPhase2Visual(c.phase2Triggered);
      }
      onHudUpdate({
        playerHealth: Math.max(0, Math.round(c.playerHealth)),
        playerMaxHealth: c.playerMaxHealth,
        playerBreath: Math.max(0, Math.round(c.playerBreath)),
        playerMaxBreath: c.playerMaxBreath,
        enemyName: duelist.name,
        enemyTitle: duelist.subtitle,
        arenaName: duelist.arenaName,
        enemyHealth: Math.max(0, Math.round(c.enemyHealth)),
        enemyMaxHealth: c.enemyMaxHealth,
        rallyCount: c.rallyCount,
        rallyMultiplier: c.rallyMultiplier,
        phase: c.phase,
        activeGuard: c.activeGuard,
        incomingLine: c.incomingLine,
        exposedZones: c.phase === 'riposte' ? [...c.exposedZones] : [],
        introTaunt: duelist.introTaunt,
        introProgress:
          c.phase === 'intro'
            ? Math.min(1, c.introElapsed / Math.max(0.01, c.introDuration))
            : 1,
        isPhase2: c.phase2Triggered,
        phase2BannerTitle:
          c.phase === 'phase2Intro' ? duelist.phase2Title : '',
        phase2BannerBadge:
          c.phase === 'phase2Intro' ? duelist.phase2Badge : '',
        phase2BannerCallout:
          c.phase === 'phase2Intro' ? duelist.phase2Callout : '',
        comboIndex: c.comboIndex,
        comboTotal: c.comboTotal,
        comboName: c.comboTotal > 1 ? duelist.phase2Title : '',
        cueProgress:
          c.phase === 'windup'
            ? Math.min(1, c.windupElapsed / Math.max(0.01, c.windupDuration))
            : 0,
        riposteRemaining:
          c.phase === 'riposte'
            ? Math.max(0, c.riposteRemaining / Math.max(0.01, c.riposteMax))
            : 0,
        impactFlash: Math.min(1, c.clashFlashTimer / 0.16),
        isFinisherSlowMo: c.finisherSlowMo > 0,
        isFeinting: c.feintTriggered,
        isStaggered: c.phase === 'playerStagger',
        feedbackText: c.feedbackText,
        feedbackTone: c.feedbackTone,
        feedbackId: c.feedbackId,
      });
    },
    [
      duelist.arenaName,
      duelist.introTaunt,
      duelist.name,
      duelist.phase2Badge,
      duelist.phase2Callout,
      duelist.phase2Title,
      duelist.subtitle,
      onHudUpdate,
    ],
  );

  useEffect(() => {
    emitHud(true);
  }, [emitHud]);

  // Trigger a crisp showcase flourish whenever the player switches opponent on the live title screen
  useEffect(() => {
    if (prevShowcaseLevelRef.current !== level) {
      prevShowcaseLevelRef.current = level;
      if (gameState.status === 'START') {
        showcaseSwitchFlashRef.current = 0.65;
        spawnSparks([0, 1.38, -1.25], 16, true);
      }
    }
  }, [level, gameState.status, spawnSparks]);

  const setFeedback = useCallback(
    (text: string, tone: 'gold' | 'emerald' | 'crimson' | 'slate') => {
      const c = combatRef.current;
      c.feedbackText = text;
      c.feedbackTone = tone;
      c.feedbackId += 1;
    },
    [],
  );

  const playBladeClash = useCallback(
    (rallyStep = 0) => {
      const clampedStep = Math.max(0, Math.min(6, rallyStep));
      if (duelist.usePlasmaBlades) {
        gameAudio.playPlasmaClash(clampedStep);
      } else {
        gameAudio.playSwordClash(clampedStep);
      }
    },
    [duelist.usePlasmaBlades],
  );

  const pickNextAttackLine = useCallback((): AttackLine => {
    const c = combatRef.current;
    const pool = duelist.attackPool;
    let choice = pool[Math.floor(Math.random() * pool.length)];
    if (choice === c.lastAttackLine && Math.random() < 0.65) {
      choice = pool[(pool.indexOf(choice) + 1) % pool.length];
    }
    c.lastAttackLine = choice;
    return choice;
  }, [duelist.attackPool]);

  const computeNeutralDelay = useCallback(
    (
      reason:
        | 'earlyBlock'
        | 'playerHit'
        | 'enemyHit'
        | 'riposteExpired'
        | 'staggerRecover'
        | 'introDone',
    ): number => {
      const c = combatRef.current;
      const base = duelist.neutralDelay * diffProfile.neutralDelayMult;
      // Leave time to read the next lesson
      if (tutorial) return 1.8;

      if (reason === 'introDone') {
        return (duelist.id === 'kyron' ? 0.34 : 0.42) * diffProfile.neutralDelayMult;
      }
      if (reason === 'staggerRecover') {
        return 0.52 * diffProfile.neutralDelayMult;
      }
      if (reason === 'riposteExpired') {
        return (duelist.id === 'lafcadio' ? 0.24 : 0.46) * diffProfile.neutralDelayMult;
      }

      // Opponent-specific rhythmic personalities
      switch (duelist.id) {
        case 'aldric': {
          // Honorable plate knight: measured breath after taking a hit, steady elsewhere
          const mult = reason === 'enemyHit' ? 1.12 : 1.0;
          return Math.max(0.28, base * mult);
        }
        case 'isolde': {
          // Capricious trickster: broken-rhythm tempo (0.52x to 1.38x)
          const jitter = 0.52 + Math.random() * 0.86;
          return Math.max(0.2, base * jitter);
        }
        case 'vane': {
          // Relentless brawler: slashes recovery when pressing an advantage after landing a hit
          if (reason === 'playerHit') {
            return Math.max(0.18, base * 0.45);
          }
          return Math.max(0.22, base * (c.phase2Triggered ? 0.82 : 0.94));
        }
        case 'lafcadio': {
          // Calculating counter-puncher: poised when neutral, instant punish on early blocks
          if (reason === 'earlyBlock') {
            return Math.max(0.12, 0.16 * diffProfile.neutralDelayMult);
          }
          return Math.max(0.26, base * 1.12);
        }
        case 'kael': {
          // Northern grandmaster: steadily accelerates as fortitude drops from 100% -> 40%
          const hpFrac = Math.max(0, Math.min(1, c.enemyHealth / Math.max(1, c.enemyMaxHealth)));
          const tempoProgress = Math.max(0, Math.min(1, (1 - hpFrac) / 0.6));
          const tempoMult = 1.04 - tempoProgress * 0.32; // 1.04x -> 0.72x
          return Math.max(0.18, base * tempoMult);
        }
        case 'kyron': {
          // Precision machine: zero-jitter metronomic cadence, brisk in Phase II Overdrive
          return Math.max(0.18, base * (c.phase2Triggered ? 0.8 : 0.96));
        }
        default:
          return Math.max(0.22, base);
      }
    },
    [diffProfile.neutralDelayMult, duelist.id, duelist.neutralDelay, tutorial],
  );

  const beginEnemyWindup = useCallback(
    (isCounterRiposte: boolean, forceSignatureCombo = false) => {
      const c = combatRef.current;
      const baseWindup = getConfig('windupDuration');
      const assistSlow = assistOn ? 1.18 : 1.0;

      if (tutorial) {
        const lesson = TUTORIAL_STEPS[c.tutorialStep];
        if (!lesson || lesson.breath) return;
        c.phase = 'windup';
        c.incomingLine = lesson.line;
        c.exposedZones = [];
        c.windupElapsed = 0;
        c.windupDuration = lesson.feint ? 2.6 : 2.2;
        c.cueStartedAt = c.clockSeconds;
        c.latchedGuard = 'none';
        c.latchedAt = -10;
        c.hasFeint = lesson.feint;
        c.feintTriggered = false;
        c.feintTargetLine = lesson.feint ? 'rightFlank' : null;
        c.swingSfxPlayed = false;
        emitHud(true);
        return;
      }

      // Start or continue a Phase 2 Signature Combo sequence
      let line: AttackLine;
      let isComboHit = false;
      let isLastComboHit = false;

      const phase2ComboChance = duelist.id === 'kyron' ? 0.75 : 0.55;
      if (forceSignatureCombo && duelist.signatureCombo.length > 0) {
        c.comboQueue = [...duelist.signatureCombo];
        c.comboTotal = c.comboQueue.length;
        c.comboIndex = 0;
      } else if (
        c.comboQueue.length === 0 &&
        c.phase2Triggered &&
        !isCounterRiposte &&
        duelist.signatureCombo.length > 1 &&
        Math.random() < phase2ComboChance
      ) {
        c.comboQueue = [...duelist.signatureCombo];
        c.comboTotal = c.comboQueue.length;
        c.comboIndex = 0;
      } else if (c.comboQueue.length === 0 && !isCounterRiposte && !c.phase2Triggered) {
        // Phase I Personality Chains (Aldric occasional 2-beat strike, Vane early flank flurries)
        if (duelist.id === 'aldric') {
          const aldricDoubleChance =
            difficulty === 'squire' ? 0 : difficulty === 'musketeer' ? 0.22 : 0.32;
          if (Math.random() < aldricDoubleChance) {
            c.comboQueue = [pickNextAttackLine(), 'overhead'];
            c.comboTotal = 2;
            c.comboIndex = 0;
          }
        } else if (duelist.id === 'vane') {
          const vaneFlurryChance =
            difficulty === 'squire' ? 0.12 : difficulty === 'musketeer' ? 0.28 : 0.44;
          if (Math.random() < vaneFlurryChance) {
            const firstFlank: AttackLine =
              Math.random() < 0.5 ? 'rightFlank' : 'leftFlank';
            const secondFlank: AttackLine =
              firstFlank === 'rightFlank' ? 'leftFlank' : 'rightFlank';
            c.comboQueue = [firstFlank, secondFlank];
            c.comboTotal = 2;
            c.comboIndex = 0;
          }
        }
      }

      if (c.comboQueue.length > 0) {
        line = c.comboQueue.shift()!;
        c.comboIndex += 1;
        isComboHit = true;
        isLastComboHit = c.comboQueue.length === 0;
      } else {
        c.comboIndex = 0;
        c.comboTotal = 0;
        line = pickNextAttackLine();
      }

      // Warden Kael steadily speeds up as his fortitude drops toward Phase II
      let kaelRageWindup = 1.0;
      if (duelist.id === 'kael') {
        const hpFrac = Math.max(0, Math.min(1, c.enemyHealth / Math.max(1, c.enemyMaxHealth)));
        const tempoProgress = Math.max(0, Math.min(1, (1 - hpFrac) / 0.6));
        kaelRageWindup = 1.0 - tempoProgress * 0.1;
      }

      const phase2Speed = c.phase2Triggered ? 0.94 : 1.0;
      const counterFactor = isCounterRiposte
        ? Math.max(0.95, duelist.windupFactor * 0.88)
        : isComboHit && c.comboIndex > 1
          ? Math.max(0.92, duelist.windupFactor * 0.86)
          : duelist.windupFactor * phase2Speed * kaelRageWindup;

      c.phase = 'windup';
      c.incomingLine = line;
      c.exposedZones = [];
      c.comboFinisherOpen = false;
      c.windupElapsed = 0;
      c.consecutiveNeutralPokes = 0;
      c.counterAfterHit = false;
      c.cueStartedAt = c.clockSeconds;
      c.latchedGuard = 'none';
      c.latchedAt = -10;
      c.windupDuration = Math.max(
        diffProfile.minWindupSec * assistSlow,
        baseWindup * assistSlow * counterFactor * diffProfile.windupMult,
      );

      const effectiveFeintChance = duelist.feintChance * diffProfile.feintMult;
      const shouldFeint = isComboHit
        ? duelist.comboFeintMode === 'all' ||
          (isLastComboHit && duelist.comboFeintMode === 'last')
        : effectiveFeintChance > 0 &&
          !isCounterRiposte &&
          Math.random() < effectiveFeintChance;

      c.hasFeint = shouldFeint;
      c.feintTriggered = false;
      c.swingSfxPlayed = false;
      if (shouldFeint) {
        const altLines = (
          ['overhead', 'rightFlank', 'leftFlank', 'thrust'] as AttackLine[]
        ).filter((l) => l !== line);
        c.feintTargetLine =
          altLines[Math.floor(Math.random() * altLines.length)];
        c.windupDuration = Math.max(
          c.windupDuration + 0.38,
          1.34 * assistSlow * diffProfile.windupMult,
        );
      } else {
        c.feintTargetLine = null;
      }

      emitHud(true);
    },
    [
      assistOn,
      diffProfile.feintMult,
      diffProfile.minWindupSec,
      diffProfile.windupMult,
      difficulty,
      duelist.comboFeintMode,
      duelist.feintChance,
      duelist.id,
      duelist.signatureCombo,
      duelist.windupFactor,
      emitHud,
      pickNextAttackLine,
      tutorial,
    ],
  );

  const handleZoneStrike = useCallback(
    (zone: BodyZone, isQuickKey = false) => {
      if (gameStateRef.current.status !== 'PLAYING' || isPaused) return;
      const c = combatRef.current;
      if (c.finished || c.phase === 'playerStagger' || c.strikeCooldown > 0) {
        return;
      }

      // Clicking/tapping opponent skips the opening salute cleanly
      if (c.phase === 'intro') {
        if (c.introElapsed >= 0.14) {
          c.phase = 'neutral';
          c.phaseTimer = 0.35;
          saluteProgressRef.current = 0;
          gameAudio.playCrispClick();
          setFeedback('EN GARDE!', 'gold');
          emitHud(true);
        }
        return;
      }

      const isRiposte = c.phase === 'riposte';
      if (tutorial && !isRiposte) {
        setFeedback('WAIT FOR HIS ATTACK', 'slate');
        emitHud(false);
        return;
      }
      c.strikeCooldown = isRiposte ? 0.28 : 0.36;
      c.cameraLungeZ = isRiposte ? -0.38 : -0.22;
      // Dynamic FOV punch on strike/riposte lunges
      c.fovPunch = isRiposte ? 6.5 : 3.6;
      riposteStrikeRef.current = {
        active: true,
        timer: 0,
        duration: 0.24,
        zone,
      };
      if (duelist.usePlasmaBlades) {
        gameAudio.playPlasmaSwing(isRiposte ? 1.18 : 0.96);
      } else {
        gameAudio.playFootstepStone();
      }

      if (tutorial) {
        c.exposedZones = [];
        c.phase = 'enemyHit';
        c.phaseTimer = 0.5;
        c.cameraShake = 0.055;
        c.hitFlinchTimer = 0.32;
        c.hitFlinchZone = zone;
        gameAudio.playFencingTouch(true);
        spawnSparks([ZONE_META[zone].pos[0], ZONE_META[zone].pos[1], -1.25], 24, true);
        setFeedback('TOUCHÉ! WELL STRUCK', 'gold');
        c.tutorialStep += 1;
        onTutorialStep?.(c.tutorialStep);
        emitHud(true);
        return;
      }

      if (isRiposte) {
        // Space executes a reliable Quick Riposte; directly clicking/tapping the exposed weak-point zone awards Critical Bonus!
        const hitWeakPoint = !isQuickKey && c.exposedZones.includes(zone);
        // Surviving a Signature Combo guarantees an unparriable finisher riposte; hitting the exposed weak point also lowers counter-parry chance
        const rawParryChance =
          c.comboFinisherOpen || c.rallyCount >= 4
            ? 0
            : Math.max(
                0.12,
                (duelist.parryBaseChance - c.rallyCount * 0.12) *
                  (hitWeakPoint ? 0.65 : 1.0),
              );

        const opponentParries =
          c.enemyHealth > 26 && Math.random() < rawParryChance;

        if (opponentParries) {
          c.rallyCount += 1;
          c.rallyMultiplier = Number(
            (1 + c.rallyCount * getConfig('rallyStepBonus')).toFixed(2),
          );
          if (c.rallyCount > c.longestRallyCount) {
            c.longestRallyCount = c.rallyCount;
            c.longestRallyMult = c.rallyMultiplier;
          }
          c.defendedZone = zone;
          c.exposedZones = [];
          c.comboFinisherOpen = false;
          c.phase = 'enemyParried';
          c.phaseTimer =
            duelist.id === 'isolde'
              ? 0.18
              : Math.max(0.18, 0.3 * diffProfile.neutralDelayMult);
          c.cameraShake = 0.048;
          c.hitStopTimer = 0.065;
          c.clashFlashTimer = 0.16;
          c.clashFlashPos = [
            ZONE_META[zone].pos[0] * 0.45,
            ZONE_META[zone].pos[1],
            -0.82,
          ];
          playBladeClash(c.rallyCount);
          spawnSparks(c.clashFlashPos, 38, true);
          floatingDamageRef.current?.spawn(
            `PARRIED!`,
            'parried',
            ZONE_META[zone].pos,
            `RALLY x${c.rallyMultiplier.toFixed(1)}`,
          );
          setFeedback(
            `RALLY x${c.rallyMultiplier.toFixed(1)} · COUNTER INCOMING!`,
            'gold',
          );
          setGameState((prev) => ({
            ...prev,
            score: prev.score + Math.round(45 * c.rallyMultiplier),
          }));
          emitHud(true);
          return;
        }

        const weakPointMult = hitWeakPoint ? 1.45 : 1.0;
        const composedForm = c.playerBreath >= c.playerMaxBreath * 0.75;
        const composedMult = composedForm ? 1.15 : 1.0;
        const baseRiposte =
          getConfig('baseStrikeDamage') + getConfig('riposteBonusDamage');
        const totalDamage = Math.round(
          baseRiposte * weakPointMult * composedMult * c.rallyMultiplier,
        );
        c.enemyHealth = Math.max(0, c.enemyHealth - totalDamage);
        c.exposedZones = [];
        c.comboFinisherOpen = false;
        c.phase = 'enemyHit';
        c.phaseTimer = hitWeakPoint ? 0.52 : 0.42;
        c.cameraShake = hitWeakPoint ? 0.085 : 0.055;
        c.hitFlinchTimer = 0.32;
        c.hitFlinchZone = zone;
        if (hitWeakPoint) {
          c.criticalRipostes += 1;
          c.hitStopTimer = 0.055;
          c.clashFlashTimer = 0.16;
          c.clashFlashPos = [
            ZONE_META[zone].pos[0],
            ZONE_META[zone].pos[1],
            -1.22,
          ];
          gameAudio.playConfirmSelect();
        }
        const scoreGain = Math.round(
          totalDamage * (hitWeakPoint ? 9 : 6) * c.rallyMultiplier,
        );

        gameAudio.playFencingTouch(hitWeakPoint);
        spawnSparks(
          [ZONE_META[zone].pos[0], ZONE_META[zone].pos[1], -1.25],
          hitWeakPoint ? 34 : 16,
          true,
        );
        // Spawn juicy world-space 3D floating damage number right over the struck body zone
        floatingDamageRef.current?.spawn(
          `-${totalDamage}`,
          hitWeakPoint ? 'crit' : 'riposte',
          ZONE_META[zone].pos,
          hitWeakPoint
            ? c.rallyCount > 1
              ? `CRIT! x${c.rallyMultiplier.toFixed(1)}`
              : composedForm
                ? 'COMPOSED CRIT!'
                : 'CRITICAL RIPOSTE'
            : isQuickKey
              ? composedForm
                ? 'COMPOSED RIPOSTE'
                : 'QUICK RIPOSTE'
              : ZONE_META[zone].label.toUpperCase(),
        );

        setFeedback(
          hitWeakPoint
            ? c.rallyCount > 0
              ? `CRITICAL WEAK POINT (${ZONE_META[zone].label.toUpperCase()})! -${totalDamage} (x${c.rallyMultiplier.toFixed(1)})`
              : `CRITICAL WEAK POINT (${ZONE_META[zone].label.toUpperCase()})! -${totalDamage}`
            : isQuickKey
              ? c.rallyCount > 0
                ? `QUICK RIPOSTE! -${totalDamage} (x${c.rallyMultiplier.toFixed(1)})`
                : `QUICK RIPOSTE! -${totalDamage} (CLICK GOLD RING FOR CRIT!)`
              : `RIPOSTE ${ZONE_META[zone].label.toUpperCase()}! -${totalDamage} (AIM FOR GOLD RING!)`,
          hitWeakPoint ? 'gold' : 'emerald',
        );
        c.rallyCount = 0;
        c.rallyMultiplier = 1;

        setGameState((prev) => ({
          ...prev,
          score: prev.score + scoreGain,
        }));

        if (c.enemyHealth <= 0) {
          c.finished = true;
          c.phase = 'outro';
          c.finisherSlowMo = 0.6;
          c.finisherZone = zone;
          c.finisherFanfarePlayed = false;
          c.phaseTimer = 0.45;
          c.hitStopTimer = 0;
          c.clashFlashTimer = 0.22;
          c.clashFlashPos = [
            ZONE_META[zone].pos[0],
            ZONE_META[zone].pos[1],
            -1.2,
          ];
          if (duelist.usePlasmaBlades) {
            gameAudio.playPlasmaFinisher();
          } else {
            gameAudio.playFinisherImpact();
          }
          spawnSparks(c.clashFlashPos, 48, true);
          setFeedback('TOUCHÉ! BOUT WON!', 'gold');
        }
        emitHud(true);
        return;
      }

      if (c.phase === 'neutral') {
        // Active neutral swings cost Breath — prevents mindless click-spamming
        c.playerBreath = Math.max(0, c.playerBreath - 12);
        c.breathRegenPauseTimer = 0.65;
        c.consecutiveNeutralPokes += 1;

        // Opponents stay on active guard in neutral: 86%-96% block rate, and 100% on repeat spam
        const baseNeutralDefend = Math.min(0.96, 0.84 + duelist.level * 0.02);
        const opponentDefends =
          c.consecutiveNeutralPokes >= 2 ||
          Math.random() < baseNeutralDefend;

        if (opponentDefends) {
          c.defendedZone = zone;
          c.phase = 'enemyDefend';
          c.phaseTimer =
            duelist.id === 'lafcadio'
              ? 0.11
              : Math.max(0.18, 0.3 * diffProfile.neutralDelayMult);
          c.blockShakeTimer = 0.2;
          c.cameraShake = 0.035;
          c.clashFlashTimer = 0.12;
          c.clashFlashPos = [
            ZONE_META[zone].pos[0] * 0.5,
            ZONE_META[zone].pos[1],
            -0.96,
          ];
          // Recoil drains extra Breath when opponent parries your reckless swing
          c.playerBreath = Math.max(0, c.playerBreath - 10);
          c.breathRegenPauseTimer = 0.7;
          playBladeClash(0);
          if (duelist.usePlasmaBlades) {
            gameAudio.playPlasmaBlock();
          } else {
            gameAudio.playShieldBlock();
          }
          spawnSparks(c.clashFlashPos, 24, true);

          if (c.playerBreath <= 0) {
            c.phase = 'playerStagger';
            c.staggerTimer = getConfig('staggerDuration');
            c.staggerPunishDelivered = false;
            gameAudio.playErrorBuzz();
            setFeedback('PARRIED & WINDED! STAGGERED!', 'crimson');
          } else {
            setFeedback('GUARDED! PARRY THEIR STRIKE TO RIPOSTE', 'gold');
          }
        } else {
          // Rare probing feint slips past guard for light chip damage, then foe immediately retaliates
          const chip = Math.max(4, Math.round(getConfig('baseStrikeDamage') * 0.5));
          c.enemyHealth = Math.max(0, c.enemyHealth - chip);
          c.phase = 'enemyHit';
          c.phaseTimer = 0.24;
          c.counterAfterHit = true;
          c.cameraShake = 0.028;
          c.hitFlinchTimer = 0.24;
          c.hitFlinchZone = zone;
          gameAudio.playFencingTouch(false);
          floatingDamageRef.current?.spawn(
            `-${chip}`,
            'chip',
            ZONE_META[zone].pos,
            'GLANCE',
          );
          setFeedback(`GLANCING POKE! -${chip} · GUARD UP!`, 'emerald');
          setGameState((prev) => ({
            ...prev,
            score: prev.score + chip * 2,
          }));
          if (c.enemyHealth <= 0) {
            c.finished = true;
            c.phase = 'outro';
            c.finisherSlowMo = 0.6;
            c.finisherZone = zone;
            c.finisherFanfarePlayed = false;
            c.phaseTimer = 0.45;
            c.clashFlashTimer = 0.22;
            c.clashFlashPos = [
              ZONE_META[zone].pos[0],
              ZONE_META[zone].pos[1],
              -1.2,
            ];
            if (duelist.usePlasmaBlades) {
              gameAudio.playPlasmaFinisher();
            } else {
              gameAudio.playFinisherImpact();
            }
            spawnSparks(c.clashFlashPos, 48, true);
            setFeedback('TOUCHÉ! BOUT WON!', 'gold');
          }
        }
        emitHud(true);
      } else if (c.phase === 'windup') {
        // Swinging recklessly into an enemy wind-up wastes Breath and doesn't interrupt them
        c.playerBreath = Math.max(0, c.playerBreath - 10);
        c.breathRegenPauseTimer = 0.65;
        gameAudio.playErrorBuzz();
        setFeedback('GUARD FIRST! PARRY THE WIND-UP', 'crimson');
        emitHud(false);
      } else if (c.phase === 'enemyDefend' || c.phase === 'enemyParried') {
        c.playerBreath = Math.max(0, c.playerBreath - 8);
        c.breathRegenPauseTimer = 0.55;
        if (duelist.usePlasmaBlades) {
          gameAudio.playPlasmaBlock();
        } else {
          gameAudio.playShieldBlock();
        }
        spawnSparks([0, 1.35, -0.95], 12, false);
        setFeedback('BLADE LOCKED! PREPARE TO PARRY', 'slate');
        emitHud(false);
      }
    },
    [
      beginEnemyWindup,
      diffProfile.neutralDelayMult,
      duelist.id,
      duelist.level,
      duelist.parryBaseChance,
      duelist.usePlasmaBlades,
      emitHud,
      gameStateRef,
      isFinalBout,
      isPaused,
      playBladeClash,
      setFeedback,
      setGameState,
      spawnSparks,
      tutorial,
      onTutorialStep,
    ],
  );

  const lastConfirmRef = useRef(false);

  useFrame(({clock}, delta) => {
    // Update cascading elongated orange-gold metallic streak sparks (slows smoothly during 0.6s finisher)
    const sparksMesh = sparksMeshRef.current;
    const rawStepDt = Math.min(delta, 0.05);
    const c = combatRef.current;
    const activeTimeScale = c.finisherSlowMo > 0 ? 0.18 : 1.0;
    timeScaleRef.current = activeTimeScale;
    const sparkDt = rawStepDt * activeTimeScale;

    if (sparksMesh) {
      const pool = sparksRef.current;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) {
          _tmpVec.set(0, -100, 0);
          _tmpQuat.identity();
          _tmpVecB.setScalar(0.001);
          _tmpMatrix.compose(_tmpVec, _tmpQuat, _tmpVecB);
          sparksMesh.setMatrixAt(i, _tmpMatrix);
          continue;
        }
        p.life += sparkDt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        // Cascading gravity + subtle drag + stone floor bounce
        p.vel.y -= 14.5 * sparkDt;
        p.vel.multiplyScalar(1 - 0.55 * sparkDt);
        p.pos.addScaledVector(p.vel, sparkDt);
        if (p.pos.y < 0.025) {
          p.pos.y = 0.025;
          p.vel.y = Math.abs(p.vel.y) * 0.42;
          p.vel.x *= 0.72;
          p.vel.z *= 0.72;
        }

        const speed = p.vel.length();
        const lifeFrac = 1 - p.life / p.maxLife;
        if (speed > 0.05) {
          _tmpDir.copy(p.vel).divideScalar(speed);
          _tmpQuat.setFromUnitVectors(_upAxis, _tmpDir);
        } else {
          _tmpQuat.identity();
        }
        const thickness = Math.max(0.0035, 0.009 * lifeFrac);
        const streakLen = Math.max(0.025, Math.min(0.24, speed * 0.032) * lifeFrac);
        _tmpVecB.set(thickness, streakLen, thickness);
        _tmpMatrix.compose(p.pos, _tmpQuat, _tmpVecB);
        sparksMesh.setMatrixAt(i, _tmpMatrix);
        sparksMesh.setColorAt(i, p.color);
      }
      sparksMesh.instanceMatrix.needsUpdate = true;
      if (sparksMesh.instanceColor) {
        sparksMesh.instanceColor.needsUpdate = true;
      }
    }

    // Update 3D blade-clash impact flash burst & orange-gold spark pointLight
    if (c.clashFlashTimer > 0) {
      c.clashFlashTimer = Math.max(0, c.clashFlashTimer - rawStepDt);
    }
    const flashAlpha = Math.min(1, c.clashFlashTimer / 0.16);
    if (clashLightRef.current) {
      clashLightRef.current.position.set(
        c.clashFlashPos[0],
        c.clashFlashPos[1],
        c.clashFlashPos[2],
      );
      clashLightRef.current.intensity = flashAlpha * flashAlpha * 46;
    }
    if (clashFlashMeshRef.current) {
      clashFlashMeshRef.current.visible = flashAlpha > 0.02;
      clashFlashMeshRef.current.position.set(
        c.clashFlashPos[0],
        c.clashFlashPos[1],
        c.clashFlashPos[2],
      );
      const scale = 0.06 + (1 - flashAlpha) * 0.24;
      clashFlashMeshRef.current.scale.setScalar(scale);
    }

    // Heroic Live-3D Title Screen Showcase Animation & Cinematic Framing
    if (gameState.status === 'START') {
      const t = clock.getElapsedTime();
      const arm = swordArmRef.current;
      const torso = torsoRef.current;
      const opp = opponentRef.current;
      const kj = knightJointsRef.current;
      const blend = 1 - Math.exp(-8 * rawStepDt);

      if (showcaseSwitchFlashRef.current > 0) {
        showcaseSwitchFlashRef.current = Math.max(
          0,
          showcaseSwitchFlashRef.current - rawStepDt,
        );
      }
      const flourish = Math.sin(
        Math.min(1, showcaseSwitchFlashRef.current / 0.65) * Math.PI,
      );

      const shipMotion = duelist.rockingDeck ? getShipDeckMotion(t) : null;
      const baseFloorY = duelist.arenaType === 'ship' ? 0.008 : 0.016;

      if (arm && torso && opp) {
        // Confident heroic duelist pose (blade pitched upright & slightly forward, never clipping hats/heads)
        const targetArmX = -0.58 - 0.16 * flourish + Math.sin(t * 1.9) * 0.05;
        const targetArmY = 0.24 - 0.22 * flourish + Math.cos(t * 1.4) * 0.04;
        const targetArmZ = 0.14 - 0.28 * flourish;
        const targetTorsoY = 0.28 + Math.sin(t * 1.1) * 0.06;

        arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, targetArmX, blend);
        arm.rotation.y = THREE.MathUtils.lerp(arm.rotation.y, targetArmY, blend);
        arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, targetArmZ, blend);
        // Keep full-rig pitch at 0 so boots never tilt into the floor
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, blend);
        torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, targetTorsoY, blend);
        opp.position.z = THREE.MathUtils.lerp(opp.position.z, -1.48, blend);

        if (shipMotion) {
          // Exact world deck-plane elevation for XYZ Euler (heave - z * tan(pitch))
          opp.position.x = 0;
          opp.position.y =
            shipMotion.heave -
            opp.position.z * Math.tan(shipMotion.pitch) +
            baseFloorY;
          opp.rotation.x = shipMotion.pitch;
          opp.rotation.z = shipMotion.roll;
        } else {
          opp.position.x = 0;
          opp.position.y = baseFloorY;
          opp.rotation.x = 0;
          opp.rotation.z = 0;
        }

        if (kj.upperTorso) {
          kj.upperTorso.rotation.x = THREE.MathUtils.lerp(
            kj.upperTorso.rotation.x,
            0.04 * flourish,
            blend,
          );
          kj.upperTorso.rotation.y = THREE.MathUtils.lerp(
            kj.upperTorso.rotation.y,
            0.22 + Math.sin(t * 1.3) * 0.05,
            blend,
          );
        }
        if (kj.swordElbow) {
          kj.swordElbow.rotation.x = THREE.MathUtils.lerp(
            kj.swordElbow.rotation.x,
            -0.82 - 0.1 * flourish + Math.sin(t * 2.1) * 0.04,
            blend,
          );
          kj.swordElbow.rotation.z = THREE.MathUtils.lerp(
            kj.swordElbow.rotation.z,
            -0.16,
            blend,
          );
        }
        if (kj.swordWrist) {
          kj.swordWrist.rotation.x = THREE.MathUtils.lerp(
            kj.swordWrist.rotation.x,
            0.2 - 0.06 * flourish,
            blend,
          );
          kj.swordWrist.rotation.z = THREE.MathUtils.lerp(
            kj.swordWrist.rotation.z,
            0.06,
            blend,
          );
        }
        if (kj.head) {
          kj.head.rotation.x = THREE.MathUtils.lerp(
            kj.head.rotation.x,
            0.03 + 0.05 * flourish,
            blend,
          );
          kj.head.rotation.y = THREE.MathUtils.lerp(
            kj.head.rotation.y,
            -0.18 + Math.sin(t * 0.8) * 0.08,
            blend,
          );
        }
        if (kj.offShoulder) {
          kj.offShoulder.rotation.x = THREE.MathUtils.lerp(
            kj.offShoulder.rotation.x,
            -0.25 + Math.sin(t * 1.5) * 0.04,
            blend,
          );
          kj.offShoulder.rotation.z = THREE.MathUtils.lerp(
            kj.offShoulder.rotation.z,
            -0.38,
            blend,
          );
        }
        if (kj.offElbow) {
          kj.offElbow.rotation.x = THREE.MathUtils.lerp(
            kj.offElbow.rotation.x,
            -0.68,
            blend,
          );
        }
        if (kj.plume) {
          kj.plume.rotation.x = THREE.MathUtils.lerp(
            kj.plume.rotation.x,
            Math.sin(t * 2.4) * 0.1 - 0.14 * flourish,
            blend,
          );
          kj.plume.rotation.y = THREE.MathUtils.lerp(
            kj.plume.rotation.y,
            Math.cos(t * 1.8) * 0.09,
            blend,
          );
        }
      }

      // Heroic cinematic camera framing: offset to showcase duelist beside left panel (landscape) or above bottom dock (portrait)
      const isWide = size.width >= 600 && size.width > size.height;
      const orbitX = Math.sin(t * 0.36) * 0.42;
      const orbitY = Math.cos(t * 0.5) * 0.05;
      const deckHeave = shipMotion ? shipMotion.heave : 0;
      const camTargetX = isWide ? -0.45 + orbitX : orbitX * 0.7;
      const camTargetY = (isWide ? 1.52 : 1.58) + orbitY + deckHeave;
      const camTargetZ = isWide ? 1.58 : 2.15;
      const lookX = isWide ? -0.78 : 0;
      const lookY = (isWide ? 1.24 : 0.78) + deckHeave;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, camTargetX, blend);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, camTargetY, blend);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, camTargetZ, blend);
      camera.lookAt(lookX, lookY, -1.48);
      if (shipMotion) {
        camera.rotation.z += shipMotion.roll * 0.42;
      }

      if (camera instanceof THREE.PerspectiveCamera) {
        const showcaseFov = baseFovRef.current - (isWide ? 4 : 0);
        if (Math.abs(camera.fov - showcaseFov) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, showcaseFov, blend);
          camera.updateProjectionMatrix();
        }
      }
      return;
    }

    if (gameState.status !== 'PLAYING' || isPaused) {
      lastConfirmRef.current = Boolean(inputRef.current?.actions?.confirm);
      guardKeyStackRef.current.length = 0;
      prevGuardPressedRef.current = {
        high: false,
        left: false,
        right: false,
        back: false,
      };
      tapGuardHoldRef.current = {dir: 'none', timer: 0};
      return;
    }

    // Brief hit-stop freeze on crisp parry clashes (~65ms) while sparks & flash bloom
    if (c.hitStopTimer > 0) {
      c.hitStopTimer = Math.max(0, c.hitStopTimer - rawStepDt);
      emitHud(false);
      return;
    }

    const dt = rawStepDt;
    c.clockSeconds += dt;
    if (c.strikeCooldown > 0) c.strikeCooldown = Math.max(0, c.strikeCooldown - dt);
    if (c.hitFlinchTimer > 0) c.hitFlinchTimer = Math.max(0, c.hitFlinchTimer - dt);

    // 1. Unified Desktop + Touch Guard Reading
    const actions = inputRef.current?.actions;
    const tHeld = touchRef.current?.held;

    // Trackpad-Friendly Quick Riposte Key (Space / Enter rising edge)
    const confirmPressed = Boolean(actions?.confirm);
    const confirmJustPressed = confirmPressed && !lastConfirmRef.current;
    lastConfirmRef.current = confirmPressed;

    if (confirmJustPressed && c.phase === 'riposte' && !c.finished) {
      handleZoneStrike('chest', true);
    }

    // Most-recently-pressed (last-key-wins) guard stack so overlapping key presses during rapid feints NEVER stick!
    const pressedNow: Record<Exclude<GuardDirection, 'none'>, boolean> = {
      high: Boolean(actions?.up || tHeld?.high),
      left: Boolean(actions?.left || tHeld?.left),
      right: Boolean(actions?.right || tHeld?.right),
      back: Boolean(actions?.down || tHeld?.back),
    };
    const prevPressed = prevGuardPressedRef.current;
    const stack = guardKeyStackRef.current;
    const dirs: Exclude<GuardDirection, 'none'>[] = ['high', 'left', 'right', 'back'];

    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      if (pressedNow[d] && !prevPressed[d]) {
        // Newly pressed direction jumps to the front immediately
        const existingIdx = stack.indexOf(d);
        if (existingIdx !== -1) stack.splice(existingIdx, 1);
        stack.push(d);
      } else if (!pressedNow[d] && prevPressed[d]) {
        // Released direction is removed cleanly
        const existingIdx = stack.indexOf(d);
        if (existingIdx !== -1) stack.splice(existingIdx, 1);
      } else if (pressedNow[d] && stack.indexOf(d) === -1) {
        stack.push(d);
      }
      prevPressed[d] = pressedNow[d];
    }

    let desiredGuard: GuardDirection = 'none';
    if (c.phase !== 'playerStagger' && !c.finished && stack.length > 0) {
      desiredGuard = stack[stack.length - 1];
    }

    if (tapGuardHoldRef.current.timer > 0) {
      tapGuardHoldRef.current.timer = Math.max(
        0,
        tapGuardHoldRef.current.timer - dt,
      );
      if (tapGuardHoldRef.current.timer === 0) {
        tapGuardHoldRef.current.dir = 'none';
      }
    }

    if (desiredGuard !== c.activeGuard) {
      const prevLatched = c.latchedGuard;
      c.activeGuard = desiredGuard;
      c.guardEnteredAt = c.clockSeconds;
      c.guardAge = 0;
      if (desiredGuard !== 'none') {
        playerGuardFlashTimerRef.current = 0.22;
        tapGuardHoldRef.current = {dir: desiredGuard, timer: 0.16};
        // Urgent guard raise during a wind-up cleanly cuts the tail of any strike animation
        if (
          c.phase === 'windup' &&
          riposteStrikeRef.current.active &&
          riposteStrikeRef.current.timer > 0.08
        ) {
          riposteStrikeRef.current.active = false;
        }
      }
      if (desiredGuard !== 'none' && c.phase === 'windup') {
        // Switching from an already-committed guard mid-wind-up (e.g. recovering from a feint or panicking) costs Breath
        if (prevLatched !== 'none' && prevLatched !== desiredGuard) {
          c.playerBreath = Math.max(0, c.playerBreath - (c.feintTriggered ? 6 : 8));
          c.breathRegenPauseTimer = 0.45;
        }
        // Latch reactive guard press/tap made after the current wind-up cue appeared
        c.latchedGuard = desiredGuard;
        c.latchedAt = c.clockSeconds;
      }
      if (desiredGuard === 'back') {
        // Reserve 1 Breath when stepping back during an active thrust cue so clean evades aren't pre-staggered before resolving
        const isReactiveThrustEvade =
          c.phase === 'windup' &&
          c.incomingLine === 'thrust' &&
          c.playerBreath > 0;
        c.playerBreath = Math.max(
          isReactiveThrustEvade ? 1 : 0,
          c.playerBreath - 10,
        );
        c.breathRegenPauseTimer = Math.max(c.breathRegenPauseTimer, 0.45);
        gameAudio.playFootstepStone();
      }
    } else if (desiredGuard !== 'none') {
      c.guardAge += dt;
    } else {
      c.guardAge = 0;
    }

    // Hold latched guard visually through wind-up (or brief 0.16s tap pulse) so quick taps always move the blade crisply
    guardRef.current =
      c.activeGuard !== 'none'
        ? c.activeGuard
        : c.phase === 'windup' && c.latchedGuard !== 'none'
          ? c.latchedGuard
          : tapGuardHoldRef.current.dir !== 'none'
            ? tapGuardHoldRef.current.dir
            : 'none';
    staggeredRef.current = c.phase === 'playerStagger';

    // 2. Breath Stamina Economy (meaningful hold drain, brief post-cost regen pause, and stagger when exhausted)
    if (c.breathRegenPauseTimer > 0) {
      c.breathRegenPauseTimer = Math.max(0, c.breathRegenPauseTimer - dt);
    }
    if (c.phase !== 'playerStagger' && !c.finished) {
      if (c.activeGuard !== 'none') {
        if (c.guardAge > 0.35) {
          c.playerBreath = Math.max(
            0,
            c.playerBreath -
              12.5 *
                duelist.blockDrainFactor *
                diffProfile.blockDrainMult *
                dt,
          );
          c.breathRegenPauseTimer = Math.max(c.breathRegenPauseTimer, 0.35);
          const holdingReactiveMatch =
            c.phase === 'windup' &&
            c.incomingLine !== null &&
            c.activeGuard === LINE_TO_GUARD[c.incomingLine] &&
            c.latchedGuard === c.activeGuard &&
            c.latchedAt >= c.cueStartedAt;
          if (
            c.playerBreath <= 0 &&
            (c.phase === 'neutral' ||
              (c.phase === 'windup' && !holdingReactiveMatch))
          ) {
            c.phase = 'playerStagger';
            c.staggerTimer = getConfig('staggerDuration');
            c.staggerPunishDelivered = false;
            c.incomingLine = null;
            c.latchedGuard = 'none';
            c.feintTriggered = false;
            c.comboQueue = [];
            c.comboIndex = 0;
            c.comboTotal = 0;
            c.rallyCount = 0;
            c.rallyMultiplier = 1;
            gameAudio.playErrorBuzz();
            setFeedback('GUARD COLLAPSED! STAGGERED!', 'crimson');
            emitHud(true);
          }
        }
      } else if (c.breathRegenPauseTimer <= 0) {
        c.playerBreath = Math.min(c.playerMaxBreath, c.playerBreath + 15 * dt);
      }
    }

    if (tutorial) {
      if (!TUTORIAL_STEPS[c.tutorialStep]?.breath) {
        c.playerBreath = c.playerMaxBreath;
      } else if (!c.tutorialBreathSpent) {
        // Drain faster than in a duel so the lesson stays short
        if (c.activeGuard !== 'none') c.playerBreath -= 14 * dt;
        c.playerBreath = Math.max(15, c.playerBreath);
        if (c.playerBreath <= c.playerMaxBreath * 0.5) {
          c.tutorialBreathSpent = true;
          setFeedback('NOW LET GO AND RECOVER', 'gold');
          emitHud(true);
        }
      } else {
        c.playerBreath = Math.max(15, c.playerBreath);
        if (c.activeGuard === 'none' && c.playerBreath >= c.playerMaxBreath * 0.9) {
          setFeedback('BREATH RECOVERED!', 'gold');
          c.tutorialStep += 1;
          onTutorialStep?.(c.tutorialStep);
          emitHud(true);
        }
      }
    }

    // 3. Duel State Machine
    if (c.phase === 'intro') {
      if (!c.introSfxPlayed) {
        c.introSfxPlayed = true;
        if (duelist.usePlasmaBlades) {
          gameAudio.playPlasmaIgnite();
        } else {
          gameAudio.playSwordClash(0);
        }
      }
      c.introElapsed += dt;
      saluteProgressRef.current = Math.min(
        1,
        c.introElapsed / Math.max(0.01, c.introDuration),
      );

      // Skippable on any directional/confirm key, click, or touch after tiny 0.06s debounce
      const anySkipInput =
        c.introElapsed >= 0.06 &&
        Boolean(
          actions?.up ||
            actions?.down ||
            actions?.left ||
            actions?.right ||
            actions?.confirm ||
            actions?.tap ||
            inputRef.current?.pointer?.down ||
            touchRef.current?.stickActive,
        );

      if (anySkipInput || c.introElapsed >= c.introDuration) {
        c.phase = 'neutral';
        c.phaseTimer = anySkipInput
          ? 0.28 * diffProfile.neutralDelayMult
          : computeNeutralDelay('introDone');
        saluteProgressRef.current = 0;
        if (anySkipInput) {
          gameAudio.playCrispClick();
        }
        setFeedback(`EN GARDE, ${duelist.name.toUpperCase()}!`, 'gold');
        emitHud(true);
      }
    } else if (c.phase === 'outro') {
      if (c.finisherSlowMo > 0) {
        // Real-time 0.6s theatrical slow-motion zoom window
        c.finisherSlowMo = Math.max(0, c.finisherSlowMo - rawStepDt);
        if (c.finisherSlowMo === 0 && !c.finisherFanfarePlayed) {
          c.finisherFanfarePlayed = true;
          if (!isFinalBout) {
            gameAudio.playLevelUpStinger();
          } else {
            // Final bout grand tiered musical fanfare launches immediately on VICTORY screen
            gameAudio.playConfirmSelect();
          }
          emitHud(false);
        }
      } else {
        c.phaseTimer -= rawStepDt;
        if (c.phaseTimer <= 0) {
          if (c.enemyHealth <= 0) {
            const noHitBonus = c.hitsTaken === 0 ? 300 : 0;
            const parryAccuracy =
              c.totalDefenses > 0
                ? Math.round((c.successfulParries / c.totalDefenses) * 100)
                : 100;
            const hpRatio = c.playerHealth / Math.max(1, c.playerMaxHealth);
            const rating =
              parryAccuracy * 0.6 +
              (c.hitsTaken === 0 ? 25 : Math.round(hpRatio * 20)) +
              Math.min(15, c.longestRallyCount * 5 + c.criticalRipostes * 4);

            let rank: DuelistRankLetter = 'C';
            let title: BoutSummary['title'] = 'Squire';
            if (rating >= 88 || (c.hitsTaken === 0 && parryAccuracy >= 80)) {
              rank = 'S';
              title = 'Grandmaster';
            } else if (rating >= 72) {
              rank = 'A';
              title = 'Cavalier';
            } else if (rating >= 54) {
              rank = 'B';
              title = 'Duelist';
            }

            onBoutSummary?.({
              rank,
              title,
              parryAccuracy,
              successfulParries: c.successfulParries,
              totalDefenses: c.totalDefenses,
              longestRallyCount: c.longestRallyCount,
              longestRallyMult: c.longestRallyMult,
              criticalRipostes: c.criticalRipostes,
              hitsTaken: c.hitsTaken,
              noHitBonus,
              victoryBonus: duelist.victoryBonus,
              opponentName: duelist.name,
              arenaName: duelist.arenaName,
            });

            setGameState((prev) => ({
              ...prev,
              status: isFinalBout ? 'VICTORY' : 'LEVEL_COMPLETE',
              score: prev.score + duelist.victoryBonus + noHitBonus,
            }));
          } else {
            setGameState((prev) => ({
              ...prev,
              status: 'GAME_OVER',
            }));
          }
          return;
        }
      }
    } else if (c.phase === 'playerStagger') {
      c.staggerTimer -= dt;
      // Opponent capitalizes on your staggered opening with a clean tournament touché!
      if (!c.staggerPunishDelivered && c.staggerTimer <= 0.62) {
        c.staggerPunishDelivered = true;
        c.hitsTaken += 1;
        const punishScale =
          difficulty === 'squire' ? 0.65 : difficulty === 'musketeer' ? 1.0 : 1.2;
        const punishDmg = Math.max(
          5,
          Math.round(duelist.damage * diffProfile.enemyDamageMult * punishScale),
        );
        c.playerHealth = Math.max(0, c.playerHealth - punishDmg);
        c.cameraShake = 0.13;
        c.clashFlashTimer = 0.14;
        c.clashFlashPos = [0, 1.38, -0.55];
        if (duelist.usePlasmaBlades) {
          gameAudio.playPlasmaSwing(1.1);
        }
        gameAudio.playFencingTouch(false);
        gameAudio.playErrorBuzz();
        spawnSparks([0, 1.36, -0.55], 18, false);

        if (c.playerHealth <= 0) {
          c.finished = true;
          c.phase = 'outro';
          c.phaseTimer = 0.85;
          gameAudio.playDefeatMotif();
          setFeedback('STAGGERED & OUTDUELED!', 'crimson');
        } else {
          setFeedback(`GUARD BROKEN! -${punishDmg} FORTITUDE`, 'crimson');
        }
        emitHud(true);
      } else if (c.staggerTimer <= 0 && !c.finished) {
        c.phase = 'neutral';
        c.phaseTimer = computeNeutralDelay('staggerRecover');
        c.playerBreath = Math.round(c.playerMaxBreath * 0.45);
        setFeedback('RECOVERED! READY YOUR BLADE', 'slate');
        emitHud(true);
      }
    } else if (c.phase === 'neutral') {
      c.phaseTimer -= dt;
      if (c.phaseTimer <= 0) {
        beginEnemyWindup(false);
      }
    } else if (c.phase === 'windup') {
      c.windupElapsed += dt;

      if (
        c.hasFeint &&
        !c.feintTriggered &&
        c.feintTargetLine &&
        c.windupElapsed >= c.windupDuration - Math.max(0.88, 0.88 * diffProfile.windupMult)
      ) {
        c.feintTriggered = true;
        c.incomingLine = c.feintTargetLine;
        c.cueStartedAt = c.clockSeconds;
        c.latchedGuard = 'none';
        c.latchedAt = -10;
        tapGuardHoldRef.current = {dir: 'none', timer: 0};
        gameAudio.playConfirmSelect();
        setFeedback('FEINT! WATCH THE NEW LINE!', 'gold');
        emitHud(false);
      }

      // Dramatic plasma blade Doppler swing whoosh as Kyron unleashes his strike
      if (
        duelist.usePlasmaBlades &&
        !c.swingSfxPlayed &&
        c.windupElapsed >= c.windupDuration * 0.78
      ) {
        c.swingSfxPlayed = true;
        gameAudio.playPlasmaSwing(c.phase2Triggered ? 1.15 : 1.02);
      }

      if (c.windupElapsed >= c.windupDuration) {
        const line = c.incomingLine ?? 'overhead';
        const neededGuard = LINE_TO_GUARD[line];
        const parryWindowSec =
          getConfig('parryWindow') +
          diffProfile.parryBonusSec +
          (assistOn ? 0.22 : 0);

        // Player defended the right line if they reacted during the cue (tap or hold) OR were holding it
        const reactedDuringCue =
          c.latchedGuard === neededGuard && c.latchedAt >= c.cueStartedAt;
        const holdingCorrectGuard = c.activeGuard === neededGuard;

        c.totalDefenses += 1;

        if (tutorial) {
          c.incomingLine = null;
          c.latchedGuard = 'none';
          c.feintTriggered = false;
          c.phase = 'neutral';
          c.phaseTimer = computeNeutralDelay('playerHit');
          if (reactedDuringCue || holdingCorrectGuard) {
            c.clashFlashTimer = 0.16;
            c.clashFlashPos = [0.08, 1.44, -0.38];
            spawnSparks([0.08, 1.44, -0.38], 42, true);
            playBladeClash(0);
            if (TUTORIAL_STEPS[c.tutorialStep]?.title === 'Riposte') {
              c.exposedZones = LINE_EXPOSED_ZONES[line];
              c.phase = 'riposte';
              c.riposteMax = 6;
              c.riposteRemaining = 6;
              setFeedback('PARRIED! NOW STRIKE', 'gold');
            } else {
              setFeedback('PARRIED! WELL DONE', 'gold');
              c.tutorialStep += 1;
              onTutorialStep?.(c.tutorialStep);
            }
          } else {
            gameAudio.playErrorBuzz();
            setFeedback('NOT QUITE. TRY THAT AGAIN', 'slate');
          }
          emitHud(true);
          return;
        }

        if (reactedDuringCue || holdingCorrectGuard) {
          const forgivingBout =
            duelist.forgivingCueParry ||
            diffProfile.alwaysForgivingParry ||
            assistOn;
          const latchAge = c.clockSeconds - c.latchedAt;
          const isTimedParry =
            reactedDuringCue &&
            (forgivingBout ||
              latchAge <= Math.max(parryWindowSec, c.windupDuration * 0.72));

          if (isTimedParry) {
            c.successfulParries += 1;
            const hasMoreComboHits = c.comboQueue.length > 0;
            c.playerBreath = Math.min(
              c.playerMaxBreath,
              c.playerBreath +
                Math.round(
                  getConfig('parryBreathGain') * (hasMoreComboHits ? 0.75 : 1),
                ) +
                (neededGuard === 'back' ? 10 : 0),
            );
            c.breathRegenPauseTimer = 0;
            c.incomingLine = null;
            c.latchedGuard = 'none';
            c.feintTriggered = false;
            c.cameraShake = 0.038;
            c.hitStopTimer = 0.062;
            c.clashFlashTimer = 0.16;
            c.clashFlashPos = [0.08, 1.44, -0.38];
            spawnSparks([0.08, 1.44, -0.38], 42, true);

            if (hasMoreComboHits) {
              // Mid-combo parry! Escalate Rally Multiplier and step chime pitch upward!
              c.rallyCount += 1;
              c.rallyMultiplier = Number(
                (1 + c.rallyCount * getConfig('rallyStepBonus')).toFixed(2),
              );
              if (c.rallyCount > c.longestRallyCount) {
                c.longestRallyCount = c.rallyCount;
                c.longestRallyMult = c.rallyMultiplier;
              }
              playBladeClash(c.rallyCount);
              c.phase = 'enemyParried';
              c.phaseTimer =
                difficulty === 'grandmaster'
                  ? 0.18
                  : difficulty === 'musketeer'
                    ? 0.2
                    : 0.22;
              setGameState((prev) => ({
                ...prev,
                score: prev.score + Math.round(45 * c.rallyMultiplier),
              }));
              setFeedback(
                `PARRIED ${c.comboIndex}/${c.comboTotal}! RALLY x${c.rallyMultiplier.toFixed(1)} — NEXT STRIKE!`,
                'gold',
              );
              emitHud(true);
            } else {
              // Final parry (or single strike parry) -> open Riposte with Line-Specific Exposed Weak Points!
              const completedSignatureCombo = c.comboTotal > 1;
              if (completedSignatureCombo) {
                c.rallyCount += 1;
                c.rallyMultiplier = Number(
                  (1 + c.rallyCount * getConfig('rallyStepBonus')).toFixed(2),
                );
                if (c.rallyCount > c.longestRallyCount) {
                  c.longestRallyCount = c.rallyCount;
                  c.longestRallyMult = c.rallyMultiplier;
                }
              }
              playBladeClash(c.rallyCount);
              const exposed = LINE_EXPOSED_ZONES[line];
              c.exposedZones = exposed;
              c.comboFinisherOpen = completedSignatureCombo;
              c.comboIndex = 0;
              c.comboTotal = 0;
              c.phase = 'riposte';
              c.riposteMax =
                getConfig('riposteWindow') *
                  duelist.riposteFactor *
                  diffProfile.riposteMult *
                  (completedSignatureCombo ? 1.2 : 1.0) +
                (assistOn ? 0.25 : 0);
              c.riposteRemaining = c.riposteMax;
              setGameState((prev) => ({
                ...prev,
                score: prev.score + Math.round(35 * c.rallyMultiplier),
              }));
              const exposedNames = exposed
                .map((z) => ZONE_META[z].label.toUpperCase())
                .join(' / ');
              setFeedback(
                completedSignatureCombo
                  ? `COMBO BROKEN! STRIKE ${exposedNames} FOR CRIT!`
                  : `EXPOSED: ${exposedNames}! STRIKE GOLD RING!`,
                'gold',
              );
              emitHud(true);
            }
          } else {
            // Holding guard before the cue (turtling) or far too early -> Early Block (clears combo so player isn't trapped)
            const drain = Math.round(
              getConfig('earlyBlockDrain') *
                duelist.blockDrainFactor *
                diffProfile.blockDrainMult,
            );
            c.playerBreath = Math.max(0, c.playerBreath - drain);
            c.incomingLine = null;
            c.latchedGuard = 'none';
            c.feintTriggered = false;
            c.comboQueue = [];
            c.comboIndex = 0;
            c.comboTotal = 0;
            c.rallyCount = 0;
            c.rallyMultiplier = 1;
            c.blockShakeTimer = 0.24;
            c.cameraShake = 0.032;
            if (duelist.usePlasmaBlades) {
              gameAudio.playPlasmaBlock();
            } else {
              gameAudio.playShieldBlock();
            }
            spawnSparks([0.06, 1.38, -0.4], 14, false);

            if (c.playerBreath <= 0) {
              c.phase = 'playerStagger';
              c.staggerTimer = getConfig('staggerDuration');
              c.staggerPunishDelivered = false;
              gameAudio.playErrorBuzz();
              setFeedback('OUT OF BREATH! STAGGERED!', 'crimson');
            } else {
              c.breathRegenPauseTimer = 0.65;
              c.phase = 'neutral';
              c.phaseTimer = computeNeutralDelay('earlyBlock');
              setFeedback('EARLY BLOCK! -BREATH (REACT TO FLASH)', 'slate');
            }
            emitHud(true);
          }
        } else {
          c.hitsTaken += 1;
          const dmg = Math.max(
            6,
            Math.round(duelist.damage * diffProfile.enemyDamageMult),
          );
          c.playerHealth = Math.max(0, c.playerHealth - dmg);
          c.incomingLine = null;
          c.latchedGuard = 'none';
          c.feintTriggered = false;
          c.comboQueue = [];
          c.comboIndex = 0;
          c.comboTotal = 0;
          c.rallyCount = 0;
          c.rallyMultiplier = 1;
          c.cameraShake = 0.11;
          gameAudio.playFencingTouch(false);
          gameAudio.playErrorBuzz();

          if (c.playerHealth <= 0) {
            c.finished = true;
            c.phase = 'outro';
            c.phaseTimer = 0.85;
            gameAudio.playDefeatMotif();
            setFeedback('TOUCHÉ! END OF MATCH!', 'crimson');
          } else {
            c.phase = 'neutral';
            c.phaseTimer = computeNeutralDelay('playerHit');
            setFeedback(`TOUCHÉ! -${dmg} FORTITUDE`, 'crimson');
          }
          emitHud(true);
        }
      }
    } else if (c.phase === 'phase2Intro') {
      c.phaseTimer -= dt;
      if (c.phaseTimer <= 0) {
        beginEnemyWindup(false, true);
      }
    } else if (c.phase === 'riposte') {
      c.riposteRemaining -= dt;
      if (c.riposteRemaining <= 0) {
        c.phase = 'neutral';
        c.phaseTimer = computeNeutralDelay('riposteExpired');
        c.exposedZones = [];
        c.comboFinisherOpen = false;
        c.rallyCount = 0;
        c.rallyMultiplier = 1;
        setFeedback('RIPOSTE WINDOW CLOSED', 'slate');
        emitHud(true);
      }
    } else if (c.phase === 'enemyParried' || c.phase === 'enemyDefend') {
      c.phaseTimer -= dt;
      if (c.phaseTimer <= 0) {
        beginEnemyWindup(c.phase === 'enemyParried' && c.comboQueue.length === 0);
      }
    } else if (c.phase === 'enemyHit') {
      c.phaseTimer -= dt;
      if (c.phaseTimer <= 0) {
        // Trigger Boss Phase 2 & Signature Escalation at <= 40% HP!
        if (
          !c.phase2Triggered &&
          c.enemyHealth > 0 &&
          c.enemyHealth <= c.enemyMaxHealth * 0.4
        ) {
          c.phase2Triggered = true;
          c.counterAfterHit = false;
          c.phase = 'phase2Intro';
          c.phaseTimer = 1.45;
          c.cameraShake = 0.055;
          c.clashFlashTimer = 0.16;
          c.clashFlashPos = [0, 1.45, -1.1];
          if (duelist.usePlasmaBlades) {
            gameAudio.playPlasmaIgnite();
          } else {
            gameAudio.playLevelUpStinger();
          }
          playBladeClash(2);
          spawnSparks([0, 1.48, -1.15], 28, true);
          setFeedback(duelist.phase2Callout.toUpperCase(), 'gold');
          emitHud(true);
        } else if (c.counterAfterHit) {
          c.counterAfterHit = false;
          beginEnemyWindup(false);
        } else {
          c.phase = 'neutral';
          c.phaseTimer =
            computeNeutralDelay('enemyHit') * (c.phase2Triggered ? 0.86 : 1.0);
          emitHud(true);
        }
      }
    }

    // 4. Animate Opponent Posture & Articulated Multi-Joint Wind-Up / Strike
    const arm = swordArmRef.current;
    const torso = torsoRef.current;
    const opp = opponentRef.current;
    const kj = knightJointsRef.current;
    const t = clock.getElapsedTime();
    const shipMotion = duelist.rockingDeck ? getShipDeckMotion(t) : null;
    const baseFloorY = duelist.arenaType === 'ship' ? 0.008 : 0.016;

    if (arm && torso && opp) {
      let targetArmX = -0.35;
      let targetArmY = 0.25;
      let targetArmZ = 0.15;
      // Keep full-rig pitch at 0 during standing combat so boots remain flat on the floor;
      // lean is applied cleanly at the waist pivot (kj.upperTorso) instead.
      let targetTorsoX = 0;
      let targetTorsoY = 0.22;
      let targetOppZ = -1.48;

      // Multi-joint articulated knight targets (elbow, wrist, upper torso, head, off-arm, plume)
      let kjUpperX = 0;
      let kjUpperY = 0.18 + Math.sin(t * 1.6) * 0.035;
      let kjElbowX = -0.78 + Math.sin(t * 2.4) * 0.05;
      let kjElbowZ = -0.15;
      let kjWristX = 0.22;
      let kjWristZ = 0.1;
      let kjHeadX = 0.04;
      let kjHeadY = -0.16;
      let kjOffShX = -0.28 + Math.sin(t * 1.9) * 0.04;
      let kjOffShZ = -0.34;
      let kjOffElX = -0.62;
      let kjPlumeX = Math.sin(t * 2.8) * 0.08;
      let kjPlumeY = Math.cos(t * 2.1) * 0.06;

      if (c.phase === 'windup') {
        const p = Math.min(1, c.windupElapsed / Math.max(0.01, c.windupDuration));
        // Fluid anticipation curve: smooth cubic ease-out coil -> peak tension -> explosive strike snap
        const rawCoil = Math.min(1, p / 0.72);
        const coil = 1 - Math.pow(1 - rawCoil, 3);
        const rawSlash = p > 0.8 ? (p - 0.8) / 0.2 : 0;
        const slashBurst = rawSlash * rawSlash * (3 - 2 * rawSlash);

        if (c.incomingLine === 'overhead') {
          targetArmX = -2.35 * coil + 2.15 * slashBurst;
          targetArmY = 0.06 * coil;
          targetArmZ = -0.24 * coil + 0.18 * slashBurst;
          targetOppZ = -1.42 - 0.08 * coil + 0.5 * slashBurst;

          kjUpperX = -0.22 * coil + 0.48 * slashBurst;
          kjUpperY = -0.12 * coil + 0.22 * slashBurst;
          kjElbowX = -1.15 * coil + 0.88 * slashBurst;
          kjWristX = -0.48 * coil + 0.95 * slashBurst;
          kjHeadX = -0.12 * coil + 0.16 * slashBurst;
          kjHeadY = 0.05;
          kjOffShX = 0.25 * coil - 0.65 * slashBurst;
          kjOffShZ = -0.45 - 0.18 * coil;
          kjOffElX = -0.85 * coil - 0.2;
          kjPlumeX = 0.32 * coil - 0.58 * slashBurst;
        } else if (c.incomingLine === 'rightFlank') {
          targetArmX = -0.78 * coil + 0.45 * slashBurst;
          targetArmY = -1.18 * coil + 1.92 * slashBurst;
          targetArmZ = -0.98 * coil + 0.72 * slashBurst;
          targetTorsoY = -0.35 * coil + 0.62 * slashBurst;
          targetOppZ = -1.42 - 0.06 * coil + 0.48 * slashBurst;

          kjUpperY = -0.52 * coil + 0.98 * slashBurst;
          kjUpperX = 0.06 * slashBurst;
          kjElbowX = -0.95 * coil + 0.68 * slashBurst;
          kjElbowZ = -0.42 * coil + 0.35 * slashBurst;
          kjWristZ = -0.55 * coil + 0.92 * slashBurst;
          kjHeadY = 0.44 * coil - 0.68 * slashBurst;
          kjOffShX = -0.35 * coil + 0.45 * slashBurst;
          kjOffShZ = -0.55 * coil;
          kjPlumeY = 0.38 * coil - 0.68 * slashBurst;
        } else if (c.incomingLine === 'leftFlank') {
          targetArmX = -0.85 * coil + 0.45 * slashBurst;
          targetArmY = 1.25 * coil - 1.92 * slashBurst;
          targetArmZ = 1.05 * coil - 0.72 * slashBurst;
          targetTorsoY = 0.48 * coil - 0.68 * slashBurst;
          targetOppZ = -1.42 - 0.06 * coil + 0.48 * slashBurst;

          kjUpperY = 0.62 * coil - 1.05 * slashBurst;
          kjElbowX = -1.05 * coil + 0.75 * slashBurst;
          kjElbowZ = 0.45 * coil - 0.38 * slashBurst;
          kjWristZ = 0.55 * coil - 0.92 * slashBurst;
          kjHeadY = -0.45 * coil + 0.68 * slashBurst;
          kjOffShX = 0.35 * coil - 0.55 * slashBurst;
          kjOffShZ = -0.62 * slashBurst;
          kjPlumeY = -0.38 * coil + 0.68 * slashBurst;
        } else {
          // Coiled straight chest thrust -> snapping full-arm extension
          targetArmX = -0.85 * coil - 0.68 * slashBurst;
          targetArmY = 0.24 * coil - 0.1 * slashBurst;
          targetArmZ = -0.18 * coil + 0.18 * slashBurst;
          targetOppZ = -1.56 * coil - 1.48 * (1 - coil) + 0.66 * slashBurst;

          kjUpperY = -0.34 * coil + 0.52 * slashBurst;
          kjUpperX = -0.14 * coil + 0.36 * slashBurst;
          kjElbowX = -1.25 * coil + 1.15 * slashBurst;
          kjWristX = 0.35 * coil + 0.45 * slashBurst;
          kjHeadY = 0.26 * coil - 0.36 * slashBurst;
          kjOffShX = 0.38 * slashBurst;
          kjOffShZ = -0.58 * slashBurst;
          kjPlumeX = -0.45 * slashBurst;
        }
      } else if (c.phase === 'riposte') {
        targetArmX = 0.38;
        targetArmY = -0.92;
        targetArmZ = -0.78;
        targetTorsoY = -0.3;
        targetOppZ = -1.8;

        kjUpperY = -0.48;
        kjUpperX = -0.12;
        kjElbowX = -0.35;
        kjWristX = -0.35;
        kjHeadY = 0.34;
        kjOffShX = -0.52;
        kjOffShZ = -0.68;
        kjPlumeX = 0.36;
      } else if (c.phase === 'enemyDefend' || c.phase === 'enemyParried') {
        // Active directional steel parry pose intercepting the player's attack zone
        const z = c.defendedZone;
        if (z === 'head') {
          targetArmX = -1.75;
          targetArmY = 0.45;
          targetArmZ = -0.95;
          kjElbowX = -0.95;
          kjWristZ = -0.85;
          kjUpperY = -0.22;
        } else if (z === 'leftShoulder' || z === 'leftHip') {
          targetArmX = -0.95;
          targetArmY = -0.55;
          targetArmZ = -0.75;
          kjElbowX = -0.85;
          kjWristZ = -0.65;
          kjUpperY = -0.36;
        } else if (z === 'rightShoulder' || z === 'rightHip') {
          targetArmX = -0.95;
          targetArmY = 0.92;
          targetArmZ = 0.78;
          kjElbowX = -0.95;
          kjWristZ = 0.65;
          kjUpperY = 0.42;
        } else {
          targetArmX = -1.15;
          targetArmY = 0.62;
          targetArmZ = 0.35;
          kjElbowX = -1.05;
          kjWristX = 0.4;
          kjUpperY = 0.25;
        }
        targetOppZ = -1.42;
        kjOffShX = -0.45;
        kjOffShZ = -0.45;
        kjPlumeX = -0.22;
      } else if (c.phase === 'intro') {
        // Ceremonial 1.2s swashbuckler sword salute: blade stays upright & forward of hats/heads with zero clipping
        const sp = Math.min(1, c.introElapsed / Math.max(0.01, c.introDuration));
        const saluteLift =
          sp < 0.56
            ? Math.sin((sp / 0.56) * (Math.PI / 2))
            : Math.cos(((sp - 0.56) / 0.44) * (Math.PI / 2));
        targetArmX = THREE.MathUtils.lerp(-0.42, -0.72, saluteLift);
        targetArmY = THREE.MathUtils.lerp(0.24, -0.12, saluteLift);
        targetArmZ = THREE.MathUtils.lerp(0.15, -0.22, saluteLift);
        targetTorsoY = THREE.MathUtils.lerp(0.2, 0.08, saluteLift);
        targetOppZ = -1.52;
        kjUpperX = 0.08 * saluteLift;
        kjUpperY = THREE.MathUtils.lerp(0.18, 0.04, saluteLift);
        kjElbowX = THREE.MathUtils.lerp(-0.78, -0.86, saluteLift);
        kjWristX = THREE.MathUtils.lerp(0.22, 0.14, saluteLift);
        kjHeadX = 0.08 * saluteLift;
        kjHeadY = 0;
        kjOffShX = THREE.MathUtils.lerp(-0.28, 0.16, saluteLift);
        kjOffShZ = THREE.MathUtils.lerp(-0.34, -0.56, saluteLift);
        kjPlumeX = -0.14 * saluteLift;
      } else if (c.phase === 'phase2Intro') {
        // Dramatic Phase 2 battle flourish: raised upright guard held cleanly outside horns, plumes & brims
        targetArmX = -0.8;
        targetArmY = -0.26;
        targetArmZ = -0.34;
        targetTorsoY = -0.18;
        targetOppZ = -1.66;
        kjUpperX = -0.1;
        kjUpperY = -0.22;
        kjElbowX = -0.68;
        kjWristX = 0.14;
        kjHeadY = 0.16;
        kjOffShX = -0.4;
        kjOffShZ = -0.6;
        kjPlumeX = -0.24 + Math.sin(t * 10) * 0.12;
      } else if (c.phase === 'playerStagger') {
        // Opponent winds up and delivers a sharp punish lunge on your staggered opening
        const sp = Math.max(0, Math.min(1, 1 - c.staggerTimer / Math.max(0.01, getConfig('staggerDuration'))));
        const coil = sp < 0.5 ? sp * 2 : Math.max(0, 1 - (sp - 0.5) * 2);
        const strike = sp >= 0.48 && sp <= 0.78 ? Math.sin(((sp - 0.48) / 0.3) * Math.PI) : 0;
        targetArmX = -0.8 - 1.2 * coil + 2.1 * strike;
        targetArmY = 0.12 - 0.1 * strike;
        targetArmZ = -0.15 + 0.18 * strike;
        targetOppZ = -1.48 - 0.08 * coil + 0.56 * strike;
        kjUpperX = -0.18 * coil + 0.44 * strike;
        kjElbowX = -1.05 * coil + 0.9 * strike;
        kjWristX = -0.25 * coil + 0.7 * strike;
        kjPlumeX = 0.25 * coil - 0.5 * strike;
      } else if (c.phase === 'enemyHit') {
        targetOppZ = -1.86;
        targetArmX = 0.22;

        // Base recoil
        kjUpperX = -0.38;
        kjUpperY = 0.22;
        kjHeadX = -0.26;
        kjElbowX = -0.42;
        kjOffShX = -0.42;
        kjPlumeX = 0.42;

        // Directional opponent hit recoil & flinch response toward struck body zone
        if (c.hitFlinchTimer > 0 && c.hitFlinchZone) {
          const flinchU = c.hitFlinchTimer / 0.32;
          const flinchAmt = Math.sin(flinchU * Math.PI);
          switch (c.hitFlinchZone) {
            case 'head':
              // Head & upper spine snap back violently
              targetTorsoX -= flinchAmt * 0.22;
              kjHeadX -= flinchAmt * 0.35;
              targetOppZ -= flinchAmt * 0.16;
              break;
            case 'chest':
              // Deep torso recoil backward
              targetTorsoX -= flinchAmt * 0.18;
              kjUpperX -= flinchAmt * 0.24;
              targetOppZ -= flinchAmt * 0.18;
              break;
            case 'leftShoulder':
              // Torso spins sharply to opponent's right
              targetTorsoY += flinchAmt * 0.32;
              kjUpperY += flinchAmt * 0.28;
              break;
            case 'rightShoulder':
              // Torso spins sharply to opponent's left
              targetTorsoY -= flinchAmt * 0.32;
              kjUpperY -= flinchAmt * 0.28;
              break;
            case 'leftHip':
              targetTorsoY += flinchAmt * 0.22;
              break;
            case 'rightHip':
              targetTorsoY -= flinchAmt * 0.22;
              break;
          }
        }
      } else if (c.phase === 'outro' && c.enemyHealth <= 0) {
        // Crisp touché recoil during 0.6s slow-mo, followed by an honorable salute & bow of concession
        if (c.finisherSlowMo > 0) {
          targetTorsoY = 0.28;
          targetOppZ = -1.74;
          targetArmX = -0.35;
          targetArmY = -0.65;
          kjUpperX = -0.22;
          kjUpperY = 0.24;
          kjHeadX = -0.14;
          kjElbowX = -0.5;
          kjOffShX = -0.32;
          kjPlumeX = 0.28;
        } else {
          // Honorable tournament salute & bow of concession (feet planted upright on deck/floor)
          targetTorsoX = 0;
          targetTorsoY = 0.06;
          targetOppZ = -1.58;
          targetArmX = -0.55;
          targetArmY = 0.14;
          targetArmZ = -0.22;
          kjUpperX = 0.36;
          kjUpperY = 0.04;
          kjHeadX = 0.26;
          kjHeadY = 0;
          kjElbowX = -0.78;
          kjWristX = 0.16;
          kjOffShX = 0.28;
          kjOffShZ = -0.52;
          kjPlumeX = -0.2;
        }
      } else {
        targetArmX = -0.42 + Math.sin(t * 2.4) * 0.06;
        targetArmY = 0.24 + Math.cos(t * 1.8) * 0.05;
        targetTorsoY = 0.2 + Math.sin(t * 1.5) * 0.04;
      }

      const animDt = dt * activeTimeScale;
      const blend = 1 - Math.exp(-15 * animDt);
      const fastBlend = 1 - Math.exp(-20 * animDt);
      const plumeBlend = 1 - Math.exp(-9 * animDt);

      arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, targetArmX, fastBlend);
      arm.rotation.y = THREE.MathUtils.lerp(arm.rotation.y, targetArmY, fastBlend);
      arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, targetArmZ, fastBlend);
      torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, targetTorsoX, blend);
      torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, targetTorsoY, blend);
      opp.position.z = THREE.MathUtils.lerp(opp.position.z, targetOppZ, blend);

      // Drive articulated Sir Aldric joints when mounted
      if (kj.upperTorso) {
        kj.upperTorso.rotation.x = THREE.MathUtils.lerp(
          kj.upperTorso.rotation.x,
          kjUpperX,
          blend,
        );
        kj.upperTorso.rotation.y = THREE.MathUtils.lerp(
          kj.upperTorso.rotation.y,
          kjUpperY,
          blend,
        );
      }
      if (kj.swordElbow) {
        kj.swordElbow.rotation.x = THREE.MathUtils.lerp(
          kj.swordElbow.rotation.x,
          kjElbowX,
          fastBlend,
        );
        kj.swordElbow.rotation.z = THREE.MathUtils.lerp(
          kj.swordElbow.rotation.z,
          kjElbowZ,
          fastBlend,
        );
      }
      if (kj.swordWrist) {
        kj.swordWrist.rotation.x = THREE.MathUtils.lerp(
          kj.swordWrist.rotation.x,
          kjWristX,
          fastBlend,
        );
        kj.swordWrist.rotation.z = THREE.MathUtils.lerp(
          kj.swordWrist.rotation.z,
          kjWristZ,
          fastBlend,
        );
      }
      if (kj.head) {
        kj.head.rotation.x = THREE.MathUtils.lerp(
          kj.head.rotation.x,
          kjHeadX,
          blend,
        );
        kj.head.rotation.y = THREE.MathUtils.lerp(
          kj.head.rotation.y,
          kjHeadY,
          blend,
        );
      }
      if (kj.offShoulder) {
        kj.offShoulder.rotation.x = THREE.MathUtils.lerp(
          kj.offShoulder.rotation.x,
          kjOffShX,
          blend,
        );
        kj.offShoulder.rotation.z = THREE.MathUtils.lerp(
          kj.offShoulder.rotation.z,
          kjOffShZ,
          blend,
        );
      }
      if (kj.offElbow) {
        kj.offElbow.rotation.x = THREE.MathUtils.lerp(
          kj.offElbow.rotation.x,
          kjOffElX,
          blend,
        );
      }
      if (kj.plume) {
        kj.plume.rotation.x = THREE.MathUtils.lerp(
          kj.plume.rotation.x,
          kjPlumeX,
          plumeBlend,
        );
        kj.plume.rotation.y = THREE.MathUtils.lerp(
          kj.plume.rotation.y,
          kjPlumeY,
          plumeBlend,
        );
      }

      // Exact floor & moving ship-deck surface locking so opponent boots NEVER sink into the floor
      const deckSurfaceY = shipMotion
        ? shipMotion.heave -
          opp.position.z * Math.tan(shipMotion.pitch) +
          baseFloorY
        : baseFloorY;

      opp.position.x = 0;
      if (shipMotion) {
        opp.rotation.x = shipMotion.pitch;
        opp.rotation.z = shipMotion.roll;
      } else {
        opp.rotation.x = 0;
        opp.rotation.z = 0;
      }
      opp.position.y = deckSurfaceY;
    }

    // 4b. Drive 3D Blade Slash Ribbon Trails (Enemy & Player)
    enemyBladeAnchorsRef.current.base = kj.bladeBase;
    enemyBladeAnchorsRef.current.tip = kj.bladeTip;
    enemyFeintTrailRef.current = c.phase === 'windup' && c.feintTriggered;

    let targetEnemyDrive = duelist.usePlasmaBlades ? 0.14 : 0;
    if (c.phase === 'windup') {
      const p = Math.min(1, c.windupElapsed / Math.max(0.01, c.windupDuration));
      if (p > 0.78) {
        // Subtle directional glint strictly on the live strike swing
        targetEnemyDrive = 0.75;
      } else if (c.feintTriggered && p > 0.55) {
        targetEnemyDrive = 0.35;
      }
    } else if (c.phase === 'enemyDefend' || c.phase === 'enemyParried') {
      targetEnemyDrive = 0.35;
    } else if (c.phase === 'phase2Intro') {
      targetEnemyDrive = 0.4;
    } else if (c.phase === 'playerStagger' && c.staggerTimer <= 0.75) {
      targetEnemyDrive = 0.65;
    }
    enemyTrailDriveRef.current = THREE.MathUtils.lerp(
      enemyTrailDriveRef.current,
      targetEnemyDrive,
      1 - Math.exp(-24 * dt),
    );

    if (playerGuardFlashTimerRef.current > 0) {
      playerGuardFlashTimerRef.current = Math.max(
        0,
        playerGuardFlashTimerRef.current - dt,
      );
    }
    const targetPlayerDrive = riposteStrikeRef.current.active
      ? 0.65
      : playerGuardFlashTimerRef.current > 0
        ? 0.22
        : duelist.usePlasmaBlades
          ? 0.12
          : 0;
    playerTrailDriveRef.current = THREE.MathUtils.lerp(
      playerTrailDriveRef.current,
      targetPlayerDrive,
      1 - Math.exp(-26 * dt),
    );

    // 5. First-Person Camera: Breathing Sway, Lunge FOV Punch & Heavy Block Micro-Shake
    const targetStepZ = c.activeGuard === 'back' ? 0.55 : 0;
    c.stepBackOffsetZ = THREE.MathUtils.lerp(
      c.stepBackOffsetZ,
      targetStepZ,
      1 - Math.exp(-16 * dt),
    );
    c.cameraLungeZ = THREE.MathUtils.lerp(c.cameraLungeZ, 0, 1 - Math.exp(-12 * dt));
    c.cameraShake = Math.max(0, c.cameraShake - dt * 0.35);
    c.blockShakeTimer = Math.max(0, c.blockShakeTimer - dt);

    // Subtle organic first-person breathing sway (slightly deeper when low on Breath)
    const breathFatigue = 1 + (1 - c.playerBreath / Math.max(1, c.playerMaxBreath)) * 0.55;
    const swayY = Math.sin(t * 1.45 * breathFatigue) * 0.014 * breathFatigue;
    const swayX = Math.sin(t * 0.72 * breathFatigue) * 0.009 * breathFatigue;
    const swayRoll = Math.cos(t * 0.72 * breathFatigue) * 0.0055 * breathFatigue;

    // Damped high-frequency metallic jolt on heavy early blade blocks
    let blockJoltX = 0;
    let blockJoltY = 0;
    let blockJoltRoll = 0;
    if (c.blockShakeTimer > 0) {
      const env = c.blockShakeTimer / 0.24;
      const damp = env * env;
      blockJoltX = Math.sin(t * 62) * 0.022 * damp;
      blockJoltY = -0.024 * damp + Math.cos(t * 54) * 0.016 * damp;
      blockJoltRoll = Math.sin(t * 48) * 0.024 * damp;
    }

    const shakeX = (Math.random() - 0.5) * c.cameraShake + blockJoltX;
    const shakeY = (Math.random() - 0.5) * c.cameraShake + blockJoltY;
    const deckWaveBoost =
      duelist.rockingDeck && c.phase2Triggered && c.comboTotal > 1 ? 1.45 : 1.0;
    const shipSwayX = shipMotion ? shipMotion.roll * 1.4 * deckWaveBoost : 0;
    const camDeckHeave = shipMotion
      ? shipMotion.heave - getConfig('cameraZ') * Math.tan(shipMotion.pitch)
      : 0;
    const oppDeckHeave = shipMotion
      ? shipMotion.heave - -1.48 * Math.tan(shipMotion.pitch)
      : 0;

    // Theatrical 0.6s Slow-Motion Camera Zoom on the final winning strike
    const targetFinisherZoom =
      c.phase === 'outro' && c.enemyHealth <= 0 && c.finisherSlowMo > 0 ? 1 : 0;
    c.finisherZoom = THREE.MathUtils.lerp(
      c.finisherZoom,
      targetFinisherZoom,
      1 - Math.exp(-(targetFinisherZoom > 0 ? 10 : 6) * rawStepDt),
    );
    const finMeta = ZONE_META[c.finisherZone].pos;

    camera.position.set(
      getConfig('cameraX') + swayX + shakeX + shipSwayX + finMeta[0] * 0.28 * c.finisherZoom,
      getConfig('cameraY') + camDeckHeave + swayY + shakeY + (finMeta[1] - 1.35) * 0.22 * c.finisherZoom,
      getConfig('cameraZ') + c.stepBackOffsetZ + c.cameraLungeZ - 0.58 * c.finisherZoom,
    );
    camera.lookAt(
      finMeta[0] * 0.45 * c.finisherZoom,
      1.3 + oppDeckHeave + swayY * 0.35 + (finMeta[1] - 1.3) * 0.48 * c.finisherZoom,
      -1.48,
    );
    camera.rotation.z +=
      swayRoll +
      blockJoltRoll +
      0.048 * c.finisherZoom +
      (shipMotion ? shipMotion.roll * 0.55 * deckWaveBoost : 0);

    // Dynamic FOV punch on strike/riposte lunges + riposte focus + dramatic finisher zoom tighten
    c.fovPunch = THREE.MathUtils.lerp(c.fovPunch, 0, 1 - Math.exp(-10 * dt));
    const riposteFocus = c.phase === 'riposte' ? -2.4 : 0;
    const finisherFovTighten = -12.5 * c.finisherZoom;
    const targetFovOffset = c.fovPunch + riposteFocus + finisherFovTighten;
    c.currentFovOffset = THREE.MathUtils.lerp(
      c.currentFovOffset,
      targetFovOffset,
      1 - Math.exp(-14 * rawStepDt),
    );
    if (camera instanceof THREE.PerspectiveCamera) {
      const desiredFov = baseFovRef.current + c.currentFovOffset;
      if (Math.abs(camera.fov - desiredFov) > 0.02) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
    }

    // 6. Throttle smooth HUD bar/timer sync (~20Hz)
    c.hudSyncTimer += dt;
    if (c.hudSyncTimer >= 0.05) {
      c.hudSyncTimer = 0;
      emitHud(false);
    }
  });

  return (
    <group>
      {/* Dynamic Arena Lighting Rig */}
      <ambientLight
        color={profile.ambientColor}
        intensity={profile.ambientIntensity * light.fill}
      />
      <hemisphereLight
        color={profile.hemiSkyColor}
        groundColor={profile.hemiGroundColor}
        intensity={profile.hemiIntensity * light.fill}
      />
      <directionalLight
        position={light.sunPos ?? profile.sunPos}
        intensity={profile.sunIntensity * light.sun}
        color={profile.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
        shadow-camera-near={1}
        shadow-camera-far={44}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />

      {/* Arena Environment (1 of 6 Arenas) */}
      <ArenaEnvironment
        arenaType={duelist.arenaType}
        lightingMode={lightingMode}
        shipRollRef={shipRollRef}
        isPhase2={gameState.status !== 'START' && isPhase2Visual}
      />

      {/* Atmospheric Dust / Snow Motes (omitted on Alley, Pirate Ship, Library, Caverns & Orbital Bridge, which have their own) */}
      {duelist.arenaType !== 'alley' &&
        duelist.arenaType !== 'ship' &&
        duelist.arenaType !== 'library' &&
        duelist.arenaType !== 'cavern' &&
        duelist.arenaType !== 'station' && (
          <DustMotes arenaType={duelist.arenaType} lightingMode={lightingMode} />
        )}

      {/* Instanced Cascading Orange-Gold Metallic Streak Sparks */}
      <instancedMesh
        ref={sparksMeshRef}
        args={[undefined, undefined, SPARK_COUNT]}
        frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#ffffff"
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Brief Parry Impact Flash Burst & Dynamic Clash PointLight */}
      <pointLight
        ref={clashLightRef}
        color={duelist.usePlasmaBlades ? '#a3e635' : '#ffb84d'}
        intensity={0}
        distance={7.5}
        decay={1.8}
        castShadow={false}
      />
      <mesh ref={clashFlashMeshRef} visible={false}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshBasicMaterial
          color={duelist.usePlasmaBlades ? [2.2, 3.0, 1.4] : [3.2, 2.35, 1.0]}
          transparent
          opacity={0.78}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Duelist Opponent with 6 Targetable Body Zones */}
      <DuelistOpponent
        duelist={duelist}
        opponentRef={opponentRef}
        swordArmRef={swordArmRef}
        torsoRef={torsoRef}
        knightJointsRef={knightJointsRef}
        canRiposte={gameState.status !== 'START' && canRiposteVisual}
        exposedZones={exposedZonesVisual}
        isPhase2={gameState.status !== 'START' && isPhase2Visual}
        isInteractive={gameState.status === 'PLAYING' && !isPaused}
        onZoneStrike={handleZoneStrike}
      />

      {/* World-Space Floating Damage Numbers & Combat Callouts */}
      <FloatingDamageLayer
        ref={floatingDamageRef}
        visible={gameState.status === 'PLAYING' && !isPaused}
      />

      {/* First-Person Player Sword Arm (hidden on Heroic Title Showcase so opponent & arena shine cleanly) */}
      {gameState.status !== 'START' && (
        <PlayerViewmodel
          guardRef={guardRef}
          riposteStrikeRef={riposteStrikeRef}
          staggeredRef={staggeredRef}
          isPlaying={gameState.status === 'PLAYING' && !isPaused}
          usePlasmaBlade={duelist.usePlasmaBlades}
          bladeAnchorsRef={playerBladeAnchorsRef}
          timeScaleRef={timeScaleRef}
          saluteProgressRef={saluteProgressRef}
        />
      )}

      {/* Sweeping 3D Blade Slash Ribbon Trails (Mounted after rigs so transforms are fresh) */}
      <BladeRibbonTrail
        anchorsRef={enemyBladeAnchorsRef}
        activeDriveRef={enemyTrailDriveRef}
        feintActiveRef={enemyFeintTrailRef}
        palette={
          duelist.usePlasmaBlades
            ? TRAIL_PALETTES.plasmaGreen
            : duelist.enemyWeapon === 'frostBlade'
              ? TRAIL_PALETTES.frostEnemy
              : TRAIL_PALETTES.steelEnemy
        }
        minSpeedForAutoTrail={duelist.usePlasmaBlades ? 2.6 : 4.2}
        enabled={gameState.status === 'PLAYING' && !isPaused}
      />
      <BladeRibbonTrail
        anchorsRef={playerBladeAnchorsRef}
        activeDriveRef={playerTrailDriveRef}
        palette={
          duelist.usePlasmaBlades
            ? TRAIL_PALETTES.plasmaYellow
            : TRAIL_PALETTES.steelPlayer
        }
        minSpeedForAutoTrail={duelist.usePlasmaBlades ? 2.8 : 4.6}
        enabled={gameState.status === 'PLAYING' && !isPaused}
      />

      {/* Floating Riposte Prompt on Desktop while Playing & Unpaused */}
      {gameState.status === 'PLAYING' &&
        !isPaused &&
        !showTouchControls &&
        canRiposteVisual && (
          <Html position={[0, 2.22, -1.48]} center zIndexRange={[10, 0]}>
            <div className="px-2.5 py-0.5 rounded-full bg-amber-400/95 text-slate-950 font-black text-[11px] tracking-wider whitespace-nowrap shadow-lg pointer-events-none">
              CLICK GOLD BULLSEYE (CRIT) · OR PRESS SPACE
            </div>
          </Html>
        )}
    </group>
  );
}

// ============================================================================
// WebGL Context Probe & Error Boundary
// ============================================================================
function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCanvas.width = 0;
    probeCanvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function WebGlUnavailableFallback(): React.ReactElement {
  return (
    <div
      role="alert"
      className="w-full h-full flex items-center justify-center bg-zinc-950 text-zinc-300 p-6 text-center text-sm">
      3D graphics unavailable on this device or browser tab.
    </div>
  );
}

const WEBGL_CONTEXT_ERROR_RE = /webgl2? context/i;

interface CanvasErrorBoundaryProps {
  readonly children: React.ReactNode;
}

interface CanvasErrorBoundaryState {
  readonly error: Error | null;
}

class CanvasErrorBoundary extends Component {
  declare readonly props: CanvasErrorBoundaryProps;
  state: CanvasErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error): void {
    if (WEBGL_CONTEXT_ERROR_RE.test(error?.message ?? '')) {
      console.error(error);
    }
  }

  render(): React.ReactNode {
    const {error} = this.state;
    if (error) {
      if (!WEBGL_CONTEXT_ERROR_RE.test(error.message ?? '')) {
        throw error;
      }
      return <WebGlUnavailableFallback />;
    }
    return this.props.children;
  }
}

interface ArenaLight {
  /** Strength of the reflection image. */
  reflections: number;
  /** Multiplies the preset's ambient and sky light. */
  fill: number;
  /** Multiplies the preset's sun or moon. */
  sun: number;
  exposure: number;
  sunPos?: [number, number, number];
}

/**
 * Courtyard light, balanced for photographed reflections: the cloister image
 * supplies the soft fill, so flat ambient light drops and shadows gain depth.
 */
const COURTYARD_LIGHT: Record<LightingMode, ArenaLight> = {
  noon: {reflections: 0.9, fill: 0.2, sun: 1.4, exposure: 1},
  sunset: {reflections: 0.7, fill: 0.16, sun: 1.15, exposure: 1, sunPos: [-7.5, 13.5, 6.5]},
  midnight: {reflections: 0.12, fill: 0.55, sun: 0.9, exposure: 1},
  fog: {reflections: 0.6, fill: 0.3, sun: 0.8, exposure: 1},
};

/** Open sky, so each hour needs its own balance. */
const SHIP_LIGHT: Record<LightingMode, ArenaLight> = {
  noon: {reflections: 1.1, fill: 0.7, sun: 1.25, exposure: 1.15},
  sunset: {reflections: 1.1, fill: 0.65, sun: 1.15, exposure: 1.05, sunPos: [-10.5, 13.5, 4]},
  // Moonlight comes round to the side, or the rival and his blade go black
  midnight: {reflections: 1.3, fill: 1.5, sun: 1.5, exposure: 1.4, sunPos: [9, 14, 4]},
  fog: {reflections: 1.2, fill: 0.95, sun: 1.2, exposure: 1.3},
};

/** Indoors: the key light comes from the front, so the rival's face stays lit. */
const LIBRARY_LIGHT: Record<LightingMode, ArenaLight> = {
  noon: {reflections: 0.8, fill: 0.5, sun: 0.75, exposure: 1.15, sunPos: [8, 13, 8]},
  sunset: {reflections: 0.7, fill: 0.4, sun: 0.65, exposure: 1.15, sunPos: [-8, 11, 7]},
  midnight: {reflections: 0.8, fill: 0.9, sun: 0.7, exposure: 1.25, sunPos: [8, 13, 7]},
  fog: {reflections: 0.8, fill: 0.6, sun: 0.7, exposure: 1.2, sunPos: [6, 13, 8]},
};

/** Snow bounces light everywhere, so fill stays low and the key does the modelling. */
const CAVERN_LIGHT: Record<LightingMode, ArenaLight> = {
  noon: {reflections: 0.8, fill: 0.45, sun: 0.75, exposure: 1, sunPos: [8, 13, 8]},
  sunset: {reflections: 0.7, fill: 0.4, sun: 0.6, exposure: 1, sunPos: [-8, 11, 7]},
  midnight: {reflections: 0.8, fill: 0.9, sun: 0.8, exposure: 1.15, sunPos: [8, 13, 7]},
  fog: {reflections: 0.8, fill: 0.5, sun: 0.75, exposure: 1.05, sunPos: [6, 13, 8]},
};

/** The time of day sets the starlight outside; lamps keep the dark armor readable. */
const STATION_LIGHT: Record<LightingMode, ArenaLight> = {
  noon: {reflections: 0.5, fill: 0.22, sun: 0.42, exposure: 1, sunPos: [8, 13, 8]},
  sunset: {reflections: 0.45, fill: 0.2, sun: 0.4, exposure: 1, sunPos: [-8, 12, 8]},
  midnight: {reflections: 1.5, fill: 1, sun: 1.1, exposure: 1.15, sunPos: [8, 13, 8]},
  fog: {reflections: 0.55, fill: 0.28, sun: 0.45, exposure: 1.05, sunPos: [6, 13, 9]},
};

const ALLEY_LIGHT: ArenaLight = {reflections: 1.2, fill: 1.05, sun: 1.2, exposure: 1.35};

function arenaLight(arena: ArenaType, mode: LightingMode): ArenaLight {
  if (arena === 'courtyard') return COURTYARD_LIGHT[mode];
  if (arena === 'ship') return SHIP_LIGHT[mode];
  if (arena === 'library') return LIBRARY_LIGHT[mode];
  if (arena === 'cavern') return CAVERN_LIGHT[mode];
  if (arena === 'station') return STATION_LIGHT[mode];
  return ALLEY_LIGHT;
}

/** Detail levels, best first. Slower devices settle further down. */
const QUALITY_LEVELS: {dpr: number | [number, number]; contactShadows: boolean}[] = [
  {dpr: [1, 1.25], contactShadows: true},
  {dpr: 1, contactShadows: true},
  {dpr: 1, contactShadows: false},
  {dpr: 0.75, contactShadows: false},
];

/**
 * Reports when the frame rate stays under 45 for three seconds. It never asks
 * for more detail again, so quality cannot flicker up and down mid-bout.
 */
function SlowFrameWatch({level, onSlow}: {level: number; onSlow: () => void}) {
  const sample = useRef({settle: 0, time: 0, frames: 0});
  useEffect(() => {
    sample.current = {settle: 2, time: 0, frames: 0};
  }, [level]);
  useFrame((_, delta) => {
    const s = sample.current;
    if (delta > 0.5) return; // The tab was in the background.
    if (s.settle > 0) {
      s.settle -= delta;
      return;
    }
    s.time += delta;
    s.frames++;
    if (s.time < 3) return;
    if (s.frames / s.time < 45) onSlow();
    s.time = 0;
    s.frames = 0;
  });
  return null;
}

/**
 * Final image treatment. The composer switches off the renderer's own tone
 * mapping, so this restores it. Without it, bright areas clip to white.
 */
function PostEffects({contactShadows}: {contactShadows: boolean}) {
  return (
    <EffectComposer multisampling={0}>
      {contactShadows ? (
        <N8AO
          aoRadius={0.5}
          distanceFalloff={0.6}
          intensity={2.4}
          quality="performance"
          halfRes
        />
      ) : (
        <></>
      )}
      <Bloom
        luminanceThreshold={1.6}
        luminanceSmoothing={0.6}
        intensity={0.4}
        mipmapBlur
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.28} darkness={0.5} />
      <SMAA />
    </EffectComposer>
  );
}

const INITIAL_CAMERA_CONFIG = {
  fov: getConfig('fov'),
  near: 0.1,
  far: 1000,
  position: [
    getConfig('cameraX'),
    getConfig('cameraY'),
    getConfig('cameraZ'),
  ] as [number, number, number],
};

export function Game({
  gameState,
  previewLevel,
  setGameState,
  exitChat,
  gameStateRef,
  externalInputRef,
  touchRef,
  isPaused,
  assistOn,
  difficulty,
  lightingMode,
  showTouchControls,
  onHudUpdate,
  onBoutSummary,
  tutorial,
  onTutorialStep,
}: {
  gameState: GameState;
  previewLevel?: number;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  exitChat: (payload: Record<string, unknown>) => Promise<void>;
  gameStateRef: React.MutableRefObject<GameState>;
  externalInputRef?: React.MutableRefObject<InputSnapshot>;
  touchRef: React.MutableRefObject<TouchState>;
  isPaused: boolean;
  assistOn: boolean;
  difficulty: DifficultyMode;
  lightingMode: LightingMode;
  showTouchControls: boolean;
  onHudUpdate: (hud: DuelHudState) => void;
  onBoutSummary?: (summary: BoutSummary) => void;
  tutorial?: boolean;
  onTutorialStep?: (step: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});
  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);

  const [qualityLevel, setQualityLevel] = useState(0);
  const quality = QUALITY_LEVELS[qualityLevel];
  const lowerQuality = useCallback(
    () => setQualityLevel((q) => Math.min(q + 1, QUALITY_LEVELS.length - 1)),
    [],
  );

  const createGlRenderer = useCallback(
    (defaultProps: Record<string, unknown>) => {
      try {
        const context =
          !defaultProps.context &&
          defaultProps.canvas instanceof HTMLCanvasElement
            ? (defaultProps.canvas.getContext('webgl2', {
                alpha: false,
                antialias: false,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: false,
              }) ?? undefined)
            : undefined;
        const renderer = new THREE.WebGLRenderer({
          ...defaultProps,
          ...(context ? {context} : {}),
          alpha: false,
          antialias: false,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        return renderer;
      } catch (err) {
        console.error(err);
        setWebGlAvailable(false);
        return new Promise<never>(() => {});
      }
    },
    [],
  );

  return (
    <div ref={containerRef} className="w-full h-full canvas-wrapper">
      {webGlAvailable ? (
        <CanvasErrorBoundary>
          <Canvas
            shadows
            dpr={quality.dpr}
            camera={INITIAL_CAMERA_CONFIG}
            gl={createGlRenderer}>
            <Suspense fallback={null}>
              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                timeStep={1 / 60}
                interpolate={false}
                paused={isPaused || gameState.status !== 'PLAYING'}>
                <Scene
                  gameState={gameState}
                  previewLevel={previewLevel}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  exitChat={exitChat}
                  gameStateRef={gameStateRef}
                  isPaused={isPaused}
                  assistOn={assistOn}
                  difficulty={difficulty}
                  lightingMode={lightingMode}
                  showTouchControls={showTouchControls}
                  onHudUpdate={onHudUpdate}
                  onBoutSummary={onBoutSummary}
                  tutorial={tutorial}
                  onTutorialStep={onTutorialStep}
                />
              </Physics>

              <PostEffects contactShadows={quality.contactShadows} />
              <SlowFrameWatch level={qualityLevel} onSlow={lowerQuality} />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback />
      )}
    </div>
  );
}
