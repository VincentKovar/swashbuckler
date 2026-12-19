// tslint:disable
/* eslint-disable */
import type {DifficultyMode, DuelistProfile, LightingMode} from './types';
import {MusicTrack} from './utils/helper';

/** Thematic palette & typography for Swashbuckler. */
export const THEME = {
  fontDisplay: "'Cinzel', Georgia, serif",
  fontBody: "'Crimson Pro', Georgia, serif",
  bgSlate: '#0e0d14',
  panelBg: '#16131f',
  panelBorder: '#b89446',
  gold: '#f5c451',
  goldBright: '#fde68a',
  crimson: '#dc2626',
  steel: '#cbd5e1',
  emerald: '#10b981',
  ivory: '#f8f5ee',
} as const;

export interface LightingProfile {
  id: LightingMode;
  label: string;
  skyColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  torchIntensity: number;
  torchColor: string;
  exposure: number;
}

export const LIGHTING_PRESETS: Record<LightingMode, LightingProfile> = {
  noon: {
    id: 'noon',
    label: 'Noon',
    skyColor: '#90b4d8',
    fogColor: '#90b4d8',
    fogNear: 28,
    fogFar: 75,
    sunColor: '#fff5e0',
    sunIntensity: 4.5,
    sunPos: [10, 22, 12],
    hemiSkyColor: '#b9d9ff',
    hemiGroundColor: '#6f6254',
    hemiIntensity: 1.35,
    ambientColor: '#9cb2c9',
    ambientIntensity: 1.6,
    torchIntensity: 10,
    torchColor: '#ffaa44',
    exposure: 1.05,
  },
  sunset: {
    id: 'sunset',
    label: 'Afternoon',
    skyColor: '#e6dcc8',
    fogColor: '#ddd2be',
    fogNear: 24,
    fogFar: 68,
    sunColor: '#fff1d0',
    sunIntensity: 5.5,
    sunPos: [-10.5, 13.5, -3.5],
    hemiSkyColor: '#fff4de',
    hemiGroundColor: '#5c5043',
    hemiIntensity: 1.45,
    ambientColor: '#b5a692',
    ambientIntensity: 1.65,
    torchIntensity: 14,
    torchColor: '#ffaa4f',
    exposure: 1.12,
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    skyColor: '#0e1629',
    fogColor: '#0e1629',
    fogNear: 18,
    fogFar: 52,
    sunColor: '#9ab7f5',
    sunIntensity: 3.1,
    sunPos: [8, 18, -12],
    hemiSkyColor: '#4e67a3',
    hemiGroundColor: '#363945',
    hemiIntensity: 1.15,
    ambientColor: '#405078',
    ambientIntensity: 1.5,
    torchIntensity: 36,
    torchColor: '#ff9638',
    exposure: 1.12,
  },
  fog: {
    id: 'fog',
    label: 'Fog',
    skyColor: '#76828a',
    fogColor: '#76828a',
    fogNear: 7,
    fogFar: 28,
    sunColor: '#dbe5eb',
    sunIntensity: 3.2,
    sunPos: [6, 15, 6],
    hemiSkyColor: '#b7c4cc',
    hemiGroundColor: '#565c61',
    hemiIntensity: 1.3,
    ambientColor: '#8d99a3',
    ambientIntensity: 1.55,
    torchIntensity: 28,
    torchColor: '#ffb154',
    exposure: 1.0,
  },
};

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Swashbuckler',
    type: 'string',
    label: 'Game Title',
    group: 'Game',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'Game',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'Game',
  },

  // --- Camera ---
  fov: {
    value: 58,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 40,
    max: 90,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 1.62,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 1.98,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals / Theme ---
  backgroundColor: {
    value: '#0e1629',
    type: 'color',
    label: 'Background Color',
    group: 'Visuals',
  },
  primaryColor: {
    value: '#f5c451',
    type: 'color',
    label: 'Primary Gold Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Cinzel', Georgia, serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#405078',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.55,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 5,
    step: 0.1,
  },
  sunColor: {
    value: '#fff5e0',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 3.6,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 10,
    step: 0.1,
  },
  hemiSkyColor: {
    value: '#b9d9ff',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#6f6254',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.25,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 3,
    step: 0.1,
  },

  // --- Rules / Combat Tuning ---
  playerMaxHealth: {
    value: 100,
    type: 'number',
    label: 'Player Max Fortitude',
    group: 'Rules',
    min: 50,
    max: 200,
    step: 10,
  },
  playerMaxBreath: {
    value: 100,
    type: 'number',
    label: 'Player Max Breath',
    group: 'Rules',
    min: 60,
    max: 160,
    step: 10,
  },
  aldricMaxHealth: {
    value: 105,
    type: 'number',
    label: 'Sir Aldric Fortitude',
    group: 'Rules',
    min: 70,
    max: 240,
    step: 10,
  },
  isoldeMaxHealth: {
    value: 145,
    type: 'number',
    label: 'Duchess Isolde Fortitude',
    group: 'Rules',
    min: 90,
    max: 300,
    step: 10,
  },
  vaneMaxHealth: {
    value: 170,
    type: 'number',
    label: 'Captain Vane Fortitude',
    group: 'Rules',
    min: 100,
    max: 320,
    step: 10,
  },
  lafcadioMaxHealth: {
    value: 190,
    type: 'number',
    label: 'Prof. Lafcadio Fortitude',
    group: 'Rules',
    min: 100,
    max: 340,
    step: 10,
  },
  kaelMaxHealth: {
    value: 215,
    type: 'number',
    label: 'Warden Kael Fortitude',
    group: 'Rules',
    min: 120,
    max: 360,
    step: 10,
  },
  kyronMaxHealth: {
    value: 240,
    type: 'number',
    label: 'Commander Kyron Fortitude',
    group: 'Rules',
    min: 120,
    max: 400,
    step: 10,
  },
  windupDuration: {
    value: 0.85,
    type: 'number',
    label: 'Attack Cue Duration (s)',
    group: 'Rules',
    min: 0.55,
    max: 1.35,
    step: 0.05,
  },
  parryWindow: {
    value: 0.45,
    type: 'number',
    label: 'Active Parry Window (s)',
    group: 'Rules',
    min: 0.2,
    max: 0.75,
    step: 0.05,
  },
  riposteWindow: {
    value: 0.85,
    type: 'number',
    label: 'Riposte Window (s)',
    group: 'Rules',
    min: 0.5,
    max: 1.4,
    step: 0.05,
  },
  earlyBlockDrain: {
    value: 28,
    type: 'number',
    label: 'Early Block Breath Drain',
    group: 'Rules',
    min: 10,
    max: 50,
    step: 2,
  },
  parryBreathGain: {
    value: 22,
    type: 'number',
    label: 'Parry Breath Restore',
    group: 'Rules',
    min: 5,
    max: 45,
    step: 5,
  },
  baseStrikeDamage: {
    value: 10,
    type: 'number',
    label: 'Neutral Strike Touché',
    group: 'Rules',
    min: 4,
    max: 20,
    step: 2,
  },
  riposteBonusDamage: {
    value: 18,
    type: 'number',
    label: 'Riposte Base Touché',
    group: 'Rules',
    min: 10,
    max: 40,
    step: 2,
  },
  rallyStepBonus: {
    value: 0.45,
    type: 'number',
    label: 'Rally Multiplier Step',
    group: 'Rules',
    min: 0.2,
    max: 1.0,
    step: 0.05,
  },
  staggerDuration: {
    value: 1.35,
    type: 'number',
    label: 'Stagger Duration (s)',
    group: 'Rules',
    min: 0.8,
    max: 2.2,
    step: 0.1,
  },

  // --- Controls ---
  touchSwipeThresholdPx: {
    value: 20,
    type: 'number',
    label: 'Touch Swipe Threshold (px)',
    group: 'CONTROLS',
    min: 12,
    max: 40,
    step: 2,
  },

  // --- Physics ---
  gravity: {
    value: -9.81,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: 0,
    step: 0.5,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'System',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'System',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'System',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.22,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value:
      'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'Audio',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export interface DifficultyProfile {
  id: DifficultyMode;
  label: string;
  desc: string;
  windupMult: number;
  /** Fastest an enemy wind-up can get, in seconds. */
  minWindupSec: number;
  neutralDelayMult: number;
  riposteMult: number;
  enemyDamageMult: number;
  blockDrainMult: number;
  parryBonusSec: number;
  feintMult: number;
  alwaysForgivingParry: boolean;
}

export const DIFFICULTY_PRESETS: Record<DifficultyMode, DifficultyProfile> = {
  squire: {
    id: 'squire',
    label: 'Squire',
    desc: 'Wide parry windows & lighter hits · Rematch same foe on loss',
    windupMult: 1.24,
    minWindupSec: 0.85,
    neutralDelayMult: 1.0,
    riposteMult: 1.35,
    enemyDamageMult: 0.7,
    blockDrainMult: 0.65,
    parryBonusSec: 0.35,
    feintMult: 0.55,
    alwaysForgivingParry: true,
  },
  musketeer: {
    id: 'musketeer',
    label: 'Musketeer',
    desc: 'Brisk 15% faster attack cadence · Fall back 1 bout on loss',
    windupMult: 0.96,
    minWindupSec: 0.75,
    neutralDelayMult: 0.72,
    riposteMult: 1.0,
    enemyDamageMult: 1.0,
    blockDrainMult: 1.0,
    parryBonusSec: 0.14,
    feintMult: 1.0,
    alwaysForgivingParry: false,
  },
  grandmaster: {
    id: 'grandmaster',
    label: 'Grandmaster',
    desc: 'Relentless 20% faster strikes & razor parries · Gantlet reset',
    windupMult: 0.86,
    minWindupSec: 0.65,
    neutralDelayMult: 0.58,
    riposteMult: 0.85,
    enemyDamageMult: 1.22,
    blockDrainMult: 1.15,
    parryBonusSec: 0.0,
    feintMult: 1.25,
    alwaysForgivingParry: false,
  },
};

/** Complete roster of 6 selectable opponents & arenas with progressive learning curve. */
export const DUELIST_ROSTER: readonly DuelistProfile[] = [
  {
    level: 1,
    id: 'aldric',
    name: 'Sir Aldric',
    arenaType: 'courtyard',
    arenaName: 'Castle Courtyard',
    subtitle: 'Castle Courtyard · Plate Knight',
    styleSummary: 'Measured knightly cadence with occasional 2-beat follow-ups',
    maxHealth: CONFIG.aldricMaxHealth.value,
    damage: 11,
    windupFactor: 1.52,
    neutralDelay: 1.15,
    feintChance: 0,
    parryBaseChance: 0.3,
    riposteFactor: 1.55,
    blockDrainFactor: 0.5,
    forgivingCueParry: true,
    attackPool: ['overhead', 'rightFlank', 'thrust', 'leftFlank'],
    introTaunt: 'Draw your steel, challenger—let honor judge your guard!',
    phase2Title: 'HEAVY OVERHEAD CHAIN',
    phase2Badge: '2-HIT OVERHEAD CHAIN',
    phase2Callout: 'For honor and steel! Endure the Heavy Overhead Chain!',
    signatureCombo: ['overhead', 'overhead'],
    comboFeintMode: 'none',
    defaultLighting: 'sunset',
    enemyWeapon: 'broadsword',
    usePlasmaBlades: false,
    rockingDeck: false,
    musicTrack: 'titan_clash',
    victoryBonus: 350,
  },
  {
    level: 2,
    id: 'isolde',
    name: 'Duchess Isolde',
    arenaType: 'alley',
    arenaName: 'Moonlit Alley',
    subtitle: 'Moonlit Alley · Masked Musketeer',
    styleSummary: 'Broken-rhythm tempo, rapid counters & mid-swing feints',
    maxHealth: CONFIG.isoldeMaxHealth.value,
    damage: 14,
    windupFactor: 1.32,
    neutralDelay: 0.9,
    feintChance: 0.24,
    parryBaseChance: 0.44,
    riposteFactor: 1.35,
    blockDrainFactor: 0.65,
    forgivingCueParry: true,
    attackPool: ['thrust', 'rightFlank', 'leftFlank', 'overhead', 'thrust'],
    introTaunt: 'Mind the point, darling—my blade never strikes where you look.',
    phase2Title: 'RAPID DOUBLE-FEINT',
    phase2Badge: '2-HIT DOUBLE-FEINT',
    phase2Callout: 'Too predictable! Watch the blade—Double-Feint!',
    signatureCombo: ['rightFlank', 'thrust'],
    comboFeintMode: 'all',
    defaultLighting: 'midnight',
    enemyWeapon: 'sword',
    usePlasmaBlades: false,
    rockingDeck: false,
    musicTrack: 'heroes_journey',
    victoryBonus: 450,
  },
  {
    level: 3,
    id: 'vane',
    name: 'Captain Vane',
    arenaType: 'ship',
    arenaName: 'Pirate Ship Deck',
    subtitle: 'Pirate Ship Deck · Corsair Captain',
    styleSummary: 'Relentless flank flurries & aggressive follow-up pressure',
    maxHealth: CONFIG.vaneMaxHealth.value,
    damage: 17,
    windupFactor: 1.18,
    neutralDelay: 0.82,
    feintChance: 0.24,
    parryBaseChance: 0.48,
    riposteFactor: 1.2,
    blockDrainFactor: 0.8,
    forgivingCueParry: true,
    attackPool: [
      'rightFlank',
      'leftFlank',
      'rightFlank',
      'leftFlank',
      'overhead',
      'thrust',
    ],
    introTaunt: "Find yer sea legs quick, or ye'll be kissing the planks!",
    phase2Title: 'ROLLING-WAVE FLURRY',
    phase2Badge: '3-HIT FLANK FLURRY',
    phase2Callout: 'Steady yer boots! Rolling-Wave Flank Flurry!',
    signatureCombo: ['rightFlank', 'leftFlank', 'rightFlank'],
    comboFeintMode: 'none',
    defaultLighting: 'noon',
    enemyWeapon: 'cutlass',
    usePlasmaBlades: false,
    rockingDeck: true,
    musicTrack: 'tavern_tales',
    victoryBonus: 520,
  },
  {
    level: 4,
    id: 'lafcadio',
    name: 'Prof. Lafcadio',
    arenaType: 'library',
    arenaName: 'Gothic Library',
    subtitle: 'Dark Academia Library · Fencing Scholar',
    styleSummary: 'Poised tempo that instantly counters early blocks & pokes',
    maxHealth: CONFIG.lafcadioMaxHealth.value,
    damage: 19,
    windupFactor: 1.08,
    neutralDelay: 0.72,
    feintChance: 0.36,
    parryBaseChance: 0.56,
    riposteFactor: 1.1,
    blockDrainFactor: 0.9,
    forgivingCueParry: false,
    attackPool: [
      'thrust',
      'thrust',
      'leftFlank',
      'rightFlank',
      'thrust',
      'overhead',
    ],
    introTaunt: "I hope you've been studying.",
    phase2Title: "SCHOLAR'S THESIS",
    phase2Badge: 'FEINTED LUNGE CHAIN',
    phase2Callout: "Your footwork falters—refute the Scholar's Thesis!",
    signatureCombo: ['leftFlank', 'thrust'],
    comboFeintMode: 'last',
    defaultLighting: 'sunset',
    enemyWeapon: 'caneSword',
    usePlasmaBlades: false,
    rockingDeck: false,
    musicTrack: 'isolde_french',
    victoryBonus: 600,
  },
  {
    level: 5,
    id: 'kael',
    name: 'Warden Kael',
    arenaType: 'cavern',
    arenaName: 'Icy Caverns',
    subtitle: 'Icy Caverns · Northern Grandmaster',
    styleSummary: 'Accelerating northern tempo as fortitude drops toward Phase II',
    maxHealth: CONFIG.kaelMaxHealth.value,
    damage: 22,
    windupFactor: 1.02,
    neutralDelay: 0.62,
    feintChance: 0.46,
    parryBaseChance: 0.64,
    riposteFactor: 1.0,
    blockDrainFactor: 1.0,
    forgivingCueParry: false,
    attackPool: ['overhead', 'rightFlank', 'leftFlank', 'thrust'],
    introTaunt: 'The north tests iron and nerve alike. Show me your mettle!',
    phase2Title: 'FROST TEMPEST',
    phase2Badge: '3-HIT FROST TEMPEST',
    phase2Callout: 'Stand fast against the north wind! Face the Frost Tempest!',
    signatureCombo: ['overhead', 'leftFlank', 'thrust'],
    comboFeintMode: 'last',
    defaultLighting: 'fog',
    enemyWeapon: 'frostBlade',
    usePlasmaBlades: false,
    rockingDeck: false,
    musicTrack: 'kael_nordic',
    victoryBonus: 720,
  },
  {
    level: 6,
    id: 'kyron',
    name: 'Cmdr. Kyron',
    arenaType: 'station',
    arenaName: 'Orbital Bridge',
    subtitle: 'Orbital Nexus Bridge · Plasma Duelist',
    styleSummary: 'Metronomic precision & frequent multi-angle plasma bursts',
    maxHealth: CONFIG.kyronMaxHealth.value,
    damage: 24,
    windupFactor: 1.0,
    neutralDelay: 0.56,
    feintChance: 0.36,
    parryBaseChance: 0.68,
    riposteFactor: 1.0,
    blockDrainFactor: 1.0,
    forgivingCueParry: false,
    attackPool: [
      'overhead',
      'rightFlank',
      'leftFlank',
      'overhead',
      'rightFlank',
      'leftFlank',
      'thrust',
    ],
    introTaunt: 'Reactor online. Let us test your reflexes against pure plasma.',
    phase2Title: 'PLASMA OVERDRIVE',
    phase2Badge: '3-STRIKE PLASMA COMBO',
    phase2Callout: 'Overdrive online! Executing 3-Strike Plasma Combo!',
    signatureCombo: ['overhead', 'rightFlank', 'leftFlank'],
    comboFeintMode: 'none',
    defaultLighting: 'midnight',
    enemyWeapon: 'plasmaBlade',
    usePlasmaBlades: true,
    rockingDeck: false,
    musicTrack: 'kyron_synth',
    victoryBonus: 950,
  },
];

export function getDuelistByLevel(level: number): DuelistProfile {
  const idx = Math.max(0, Math.min(DUELIST_ROSTER.length - 1, level - 1));
  return DUELIST_ROSTER[idx];
}

export function getMusicUrlForTrack(
  track: DuelistProfile['musicTrack'],
): string {
  const found = AVAILABLE_MUSIC_TRACKS.find((t) => t.name === track);
  return found ? found.url : getConfig('backgroundMusicUrl');
}

/** Optional presets for the game. */
export const PRESETS = {};

/** Background music tracks available for the game to use. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'titan_clash',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/titan_clash.mp3',
    description:
      'Epic, relentless orchestral battle music with war drums and brass. Use this for boss fights or intense final levels.',
  },
  {
    name: 'heroes_journey',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/heroes_journey.mp3',
    description:
      'Uplifting orchestral adventure with horns, flute and harp. Use this for fantasy, RPG or exploration games.',
  },
  {
    name: 'tavern_tales',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/tavern_tales.mp3',
    description:
      'Lively medieval folk dance with lute and hurdy-gurdy. Use this for medieval, tavern or kingdom games.',
  },
];
