// tslint:disable
/* eslint-disable */
/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

/** Player defensive guard direction / step back. */
export type GuardDirection = 'none' | 'high' | 'left' | 'right' | 'back';

/** Opponent attack line mapped to required player response. */
export type AttackLine = 'overhead' | 'rightFlank' | 'leftFlank' | 'thrust';

/** Six targetable opponent body zones for ripostes & strikes. */
export type BodyZone =
  | 'head'
  | 'chest'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftHip'
  | 'rightHip';

/** Arena lighting presets. */
export type LightingMode = 'noon' | 'sunset' | 'midnight' | 'fog';

/** Selectable difficulty presets. */
export type DifficultyMode = 'squire' | 'musketeer' | 'grandmaster';

/** Selectable opponent identifiers. */
export type OpponentId =
  | 'aldric'
  | 'isolde'
  | 'vane'
  | 'lafcadio'
  | 'kael'
  | 'kyron';

/** Selectable arena environment identifiers. */
export type ArenaType =
  | 'courtyard'
  | 'alley'
  | 'ship'
  | 'library'
  | 'cavern'
  | 'station';

/** Weapon archetype rendered on opponent and player viewmodel. */
export type WeaponKind =
  | 'broadsword'
  | 'sword'
  | 'cutlass'
  | 'caneSword'
  | 'frostBlade'
  | 'plasmaBlade';

/** Full combat & presentation specification for a selectable duelist. */
export interface DuelistProfile {
  level: number;
  id: OpponentId;
  name: string;
  arenaType: ArenaType;
  arenaName: string;
  subtitle: string;
  styleSummary: string;
  maxHealth: number;
  damage: number;
  windupFactor: number;
  neutralDelay: number;
  feintChance: number;
  parryBaseChance: number;
  riposteFactor: number;
  blockDrainFactor: number;
  forgivingCueParry: boolean;
  attackPool: AttackLine[];
  introTaunt: string;
  phase2Title: string;
  phase2Badge: string;
  phase2Callout: string;
  signatureCombo: AttackLine[];
  comboFeintMode: 'none' | 'last' | 'all';
  defaultLighting: LightingMode;
  enemyWeapon: WeaponKind;
  usePlasmaBlades: boolean;
  rockingDeck: boolean;
  musicTrack:
    | 'tavern_tales'
    | 'heroes_journey'
    | 'titan_clash'
    | 'isolde_french'
    | 'kael_nordic'
    | 'kyron_synth';
  victoryBonus: number;
}

/** Current phase of the fencing exchange. */
export type DuelPhase =
  | 'intro'
  | 'neutral'
  | 'windup'
  | 'strike'
  | 'riposte'
  | 'phase2Intro'
  | 'playerStagger'
  | 'enemyHit'
  | 'enemyDefend'
  | 'enemyParried'
  | 'outro';

/** Snapshot synced from Game.tsx to App.tsx HUD on discrete combat events. */
export interface DuelHudState {
  playerHealth: number;
  playerMaxHealth: number;
  playerBreath: number;
  playerMaxBreath: number;
  enemyName: string;
  enemyTitle: string;
  arenaName: string;
  enemyHealth: number;
  enemyMaxHealth: number;
  rallyCount: number;
  rallyMultiplier: number;
  phase: DuelPhase;
  activeGuard: GuardDirection;
  incomingLine: AttackLine | null;
  exposedZones: BodyZone[];
  introTaunt: string;
  introProgress: number;
  isPhase2: boolean;
  phase2BannerTitle: string;
  phase2BannerBadge: string;
  phase2BannerCallout: string;
  comboIndex: number;
  comboTotal: number;
  comboName: string;
  cueProgress: number; // 0..1 during windup
  riposteRemaining: number; // 0..1 during riposte window
  impactFlash: number; // 0..1 brief parry hit-stop flash
  isFinisherSlowMo: boolean;
  isFeinting: boolean;
  isStaggered: boolean;
  feedbackText: string;
  feedbackTone: 'gold' | 'emerald' | 'crimson' | 'slate';
  feedbackId: number;
}

/** Victory rank grade. */
export type DuelistRankLetter = 'S' | 'A' | 'B' | 'C';

/** Post-bout performance scorecard emitted upon defeating a duelist. */
export interface BoutSummary {
  rank: DuelistRankLetter;
  title: 'Grandmaster' | 'Cavalier' | 'Duelist' | 'Squire';
  parryAccuracy: number; // 0..100%
  successfulParries: number;
  totalDefenses: number;
  longestRallyCount: number;
  longestRallyMult: number;
  criticalRipostes: number;
  hitsTaken: number;
  noHitBonus: number;
  victoryBonus: number;
  opponentName: string;
  arenaName: string;
}
