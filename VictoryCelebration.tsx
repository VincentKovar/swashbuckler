// tslint:disable
/* eslint-disable */
import React, {useEffect, useRef} from 'react';
import type {DifficultyMode} from './types';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface VictoryTierConfig {
  badge: string;
  headline: string;
  subline: string;
  challengePrompt: string;
  borderClass: string;
  badgeClass: string;
  headlineClass: string;
  glowShadow: string;
  fireworkIntervalMs: number;
  confettiCount: number;
  colors: string[];
  showSunburst: boolean;
}

export const VICTORY_TIER_CONFIG: Record<DifficultyMode, VictoryTierConfig> = {
  squire: {
    badge: 'SQUIRE CONQUEROR',
    headline: 'CHAMPION OF THE BLADE',
    subline:
      'You bested all six duelists and defeated Commander Kyron on Squire!',
    challengePrompt:
      'Ready to sharpen your reflexes on Musketeer difficulty?',
    borderClass: 'border-sky-300/90',
    badgeClass:
      'bg-sky-500/20 border-sky-300/70 text-sky-200',
    headlineClass: 'text-sky-200',
    glowShadow: '0 0 28px rgba(56, 189, 248, 0.38)',
    fireworkIntervalMs: 1950,
    confettiCount: 65,
    colors: ['#bae6fd', '#38bdf8', '#fde68a', '#f8fafc', '#93c5fd'],
    showSunburst: false,
  },
  musketeer: {
    badge: 'ROYAL MUSKETEER CHAMPION',
    headline: 'MASTER OF THE GILDED SWORD',
    subline:
      'Commander Kyron salutes your disciplined steel on Musketeer!',
    challengePrompt:
      'Step into legend—challenge the gantlet on Grandmaster!',
    borderClass: 'border-amber-400/95',
    badgeClass:
      'bg-amber-500/25 border-amber-300/85 text-amber-200',
    headlineClass: 'text-amber-300',
    glowShadow: '0 0 38px rgba(251, 191, 36, 0.52)',
    fireworkIntervalMs: 1100,
    confettiCount: 115,
    colors: ['#fbbf24', '#fde047', '#34d399', '#f43f5e', '#fef3c7', '#38bdf8'],
    showSunburst: true,
  },
  grandmaster: {
    badge: 'IMMORTAL GRANDMASTER',
    headline: 'LEGEND OF THE ORBITAL BLADE',
    subline:
      'Supreme triumph! You conquered all six arenas and Commander Kyron on Grandmaster!',
    challengePrompt:
      'An undefeated display of steel, timing, and plasma mastery.',
    borderClass: 'border-yellow-300',
    badgeClass:
      'bg-gradient-to-r from-amber-500/35 via-yellow-300/30 to-emerald-400/30 border-yellow-200 text-yellow-100',
    headlineClass: 'text-yellow-200',
    glowShadow:
      '0 0 55px rgba(250, 204, 21, 0.7), 0 0 95px rgba(52, 211, 153, 0.38)',
    fireworkIntervalMs: 620,
    confettiCount: 180,
    colors: [
      '#fde047',
      '#fbbf24',
      '#34d399',
      '#22d3ee',
      '#f472b6',
      '#ffffff',
      '#fb923c',
    ],
    showSunburst: true,
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Plays a bespoke, tier-scaled musical victory fanfare via Web Audio API:
 * - Squire: Warm heroic brass herald & harp flourish (C Major)
 * - Musketeer: Grand royal dual-brass coronation, timpani strikes, cymbal swell & harp cascade (D Major)
 * - Grandmaster: Full symphonic brass + celestial choir pad + sci-fi plasma synth arpeggio cascade + firework pops (E Major)
 */
export function playTieredVictoryFanfare(
  difficulty: DifficultyMode,
  volume: number,
  muted: boolean,
): () => void {
  if (muted || typeof window === 'undefined') return () => {};
  const AudioCtxClass =
    window.AudioContext ||
    (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioCtxClass) return () => {};

  const vol = Number.isFinite(volume)
    ? Math.max(0.08, Math.min(1, volume))
    : 0.35;

  let ctx: AudioContext | null = null;
  let closed = false;
  let autoCloseTimer: number | null = null;

  try {
    ctx = new AudioCtxClass();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.04;
    const master = ctx.createGain();
    master.gain.setValueAtTime(vol * 0.92, now);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-12, now);
    comp.ratio.setValueAtTime(4.5, now);

    // Rich hall reverb-style stereo echo so the fanfare rings like a grand hall
    const echoIn = ctx.createGain();
    echoIn.gain.setValueAtTime(0.32, now);
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.24, now);
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.setValueAtTime(2800, now);
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.38, now);

    master.connect(comp);
    comp.connect(ctx.destination);
    echoIn.connect(delay);
    delay.connect(echoLp);
    echoLp.connect(feedback);
    feedback.connect(delay);
    echoLp.connect(master);

    // Reusable noise buffer for snare rolls, cymbal swells, and Grandmaster fireworks pops
    const noiseLen = Math.floor(ctx.sampleRate * 1.4);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }

    const playBrass = (
      midi: number,
      startOffset: number,
      dur: number,
      gainPeak: number,
      bright = 2600,
    ) => {
      if (!ctx) return;
      const t0 = now + startOffset;
      for (const det of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToHz(midi), t0);
        osc.detune.setValueAtTime(det, t0);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.setValueAtTime(1.8, t0);
        lp.frequency.setValueAtTime(650, t0);
        lp.frequency.exponentialRampToValueAtTime(bright, t0 + 0.08);
        lp.frequency.exponentialRampToValueAtTime(bright * 0.58, t0 + dur);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(gainPeak * 0.5, t0 + 0.035);
        g.gain.setValueAtTime(gainPeak * 0.44, t0 + dur * 0.72);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.08);

        osc.connect(lp);
        lp.connect(g);
        g.connect(master);
        g.connect(echoIn);

        osc.start(t0);
        osc.stop(t0 + dur + 0.12);
      }
    };

    const playHarpChime = (
      midi: number,
      startOffset: number,
      dur: number,
      gainPeak: number,
      wave: OscillatorType = 'triangle',
    ) => {
      if (!ctx) return;
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(midiToHz(midi), t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc.connect(g);
      g.connect(master);
      g.connect(echoIn);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    };

    const playTimpani = (midi: number, startOffset: number, gainPeak: number) => {
      if (!ctx) return;
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const baseHz = midiToHz(midi);
      osc.frequency.setValueAtTime(baseHz * 1.45, t0);
      osc.frequency.exponentialRampToValueAtTime(baseHz, t0 + 0.09);

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainPeak, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);

      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    };

    const playCymbalSwell = (startOffset: number, dur: number, peak: number) => {
      if (!ctx) return;
      const t0 = now + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4800, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + dur * 0.45);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      src.connect(hp);
      hp.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    };

    const playFireworkPop = (startOffset: number, peak: number) => {
      if (!ctx) return;
      const t0 = now + startOffset;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 + Math.random() * 1400, t0);
      bp.Q.setValueAtTime(1.1, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      src.connect(bp);
      bp.connect(g);
      g.connect(echoIn);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + 0.26);
    };

    if (difficulty === 'squire') {
      // TIER 1: Warm Heroic Swashbuckler Fanfare (C Major)
      playTimpani(48, 0.0, 0.35);
      playBrass(60, 0.0, 0.22, 0.26, 2000); // C4
      playBrass(64, 0.22, 0.22, 0.27, 2200); // E4
      playBrass(67, 0.44, 0.22, 0.28, 2400); // G4
      playTimpani(48, 0.68, 0.44);
      playBrass(72, 0.68, 1.35, 0.34, 2800); // C5
      playBrass(64, 0.68, 1.35, 0.2, 1800); // E4 harmony
      playBrass(67, 0.68, 1.35, 0.2, 1800); // G4 harmony
      [72, 76, 79, 84].forEach((m, i) =>
        playHarpChime(m, 0.76 + i * 0.09, 0.9, 0.16),
      );
      autoCloseTimer = window.setTimeout(() => {
        if (!closed && ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      }, 3400);
    } else if (difficulty === 'musketeer') {
      // TIER 2: Royal Musketeer Coronation Fanfare (D Major — dual brass, timpani, cymbal swell, harp cascade)
      playCymbalSwell(0.0, 0.65, 0.12);
      playTimpani(50, 0.0, 0.42);
      playBrass(62, 0.0, 0.18, 0.28, 2400); // D4
      playBrass(62, 0.2, 0.14, 0.26, 2500); // D4
      playBrass(66, 0.36, 0.22, 0.3, 2700); // F#4
      playBrass(69, 0.58, 0.28, 0.32, 2900); // A4
      playTimpani(45, 0.58, 0.38);

      // Second triumphant ascending phrase
      playBrass(67, 0.92, 0.2, 0.28, 2700); // G4
      playBrass(71, 1.12, 0.2, 0.3, 3000); // B4
      playBrass(73, 1.32, 0.22, 0.32, 3200); // C#5

      // Grand D Major Royal Resolution Chord + Timpani + Cymbal Crash
      playTimpani(50, 1.56, 0.56);
      playCymbalSwell(1.52, 1.35, 0.18);
      playBrass(74, 1.56, 1.9, 0.36, 3600); // D5
      playBrass(69, 1.56, 1.9, 0.24, 2400); // A4
      playBrass(66, 1.56, 1.9, 0.24, 2200); // F#4
      playBrass(50, 1.56, 1.9, 0.24, 1200); // D3 bass

      // Shimmering ascending royal harp & bell cascade
      [62, 66, 69, 74, 78, 81, 86].forEach((m, i) =>
        playHarpChime(m, 1.62 + i * 0.085, 1.15, 0.18),
      );
      playFireworkPop(1.85, 0.14);
      playFireworkPop(2.35, 0.12);

      autoCloseTimer = window.setTimeout(() => {
        if (!closed && ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      }, 4800);
    } else {
      // TIER 3: LEGENDARY GRANDMASTER SYMPHONIC + SCI-FI SYNTH GALACTIC CORONATION (E Major)
      // Dramatic rapid timpani roll + brass herald intro
      [0.0, 0.11, 0.22, 0.33].forEach((t) => playTimpani(40, t, 0.32));
      playCymbalSwell(0.0, 0.55, 0.14);

      // Phrase 1: Bold E Major Heraldic Brass Call
      playBrass(64, 0.0, 0.18, 0.3, 2800); // E4
      playBrass(64, 0.2, 0.14, 0.28, 3000); // E4
      playBrass(68, 0.36, 0.22, 0.32, 3200); // G#4
      playBrass(71, 0.58, 0.34, 0.34, 3400); // B4
      playBrass(59, 0.58, 0.34, 0.24, 1800); // B3

      // Phrase 2: Chromatic Heroic Lift (C#m -> B -> A -> B7)
      playTimpani(45, 0.96, 0.44);
      playBrass(73, 0.96, 0.22, 0.32, 3400); // C#5
      playBrass(71, 1.2, 0.22, 0.32, 3500); // B4
      playBrass(73, 1.44, 0.22, 0.34, 3700); // C#5
      playBrass(75, 1.68, 0.26, 0.36, 3900); // D#5
      playTimpani(47, 1.68, 0.48);

      // Phrase 3: MASSIVE GRANDMASTER CLIMAX CHORD (E5 + Full Symphonic Brass + Sub-Bass)
      playTimpani(40, 1.98, 0.64);
      playTimpani(52, 2.04, 0.48);
      playCymbalSwell(1.94, 1.75, 0.24);
      playBrass(76, 1.98, 2.6, 0.4, 4400); // E5 soaring lead
      playBrass(71, 1.98, 2.6, 0.26, 2800); // B4
      playBrass(68, 1.98, 2.6, 0.26, 2600); // G#4
      playBrass(64, 1.98, 2.6, 0.26, 2200); // E4
      playBrass(52, 1.98, 2.6, 0.28, 1300); // E3

      // Sci-Fi Orbital Plasma Synth Shimmer Arpeggio Cascade (nod to defeating Kyron!)
      const synthCascade = [64, 68, 71, 76, 80, 83, 88, 83, 80, 88, 92];
      synthCascade.forEach((m, i) => {
        playHarpChime(m, 2.02 + i * 0.085, 1.25, 0.19, i % 2 === 0 ? 'triangle' : 'sine');
      });

      // Second celebratory high octave brass fanfare tag
      playBrass(76, 3.15, 0.2, 0.3, 4200); // E5
      playBrass(80, 3.38, 1.35, 0.36, 4600); // G#5
      playBrass(76, 3.38, 1.35, 0.24, 3000); // E5
      playTimpani(40, 3.38, 0.52);

      // Festive celebratory firework crackle bursts synced to visual launches
      [2.15, 2.55, 2.95, 3.45, 3.95].forEach((ft, idx) =>
        playFireworkPop(ft, 0.16 - idx * 0.015),
      );

      autoCloseTimer = window.setTimeout(() => {
        if (!closed && ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      }, 6400);
    }
  } catch {
    // Web Audio unavailable or blocked
  }

  return () => {
    closed = true;
    if (autoCloseTimer !== null) {
      window.clearTimeout(autoCloseTimer);
      autoCloseTimer = null;
    }
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => {});
    }
  };
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
  shimmerPhase: number;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  sparkle: boolean;
}

/**
 * Full-screen celebratory Canvas spectacle (confetti ribbons + tiered fireworks
 * + radiant golden sunburst) that scales visual excitement by difficulty tier.
 */
export function VictoryCelebrationBackdrop({
  difficulty,
  burstTrigger,
}: {
  difficulty: DifficultyMode;
  burstTrigger: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfg = VICTORY_TIER_CONFIG[difficulty];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Seed fluttering gilded confetti ribbons
    const confetti: ConfettiPiece[] = Array.from(
      {length: cfg.confettiCount},
      () => ({
        x: Math.random() * width,
        y: -Math.random() * height,
        vx: (Math.random() - 0.5) * 1.4,
        vy: 1.2 + Math.random() * (difficulty === 'grandmaster' ? 2.6 : 2.0),
        w: 5 + Math.random() * 6,
        h: 9 + Math.random() * 9,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.14,
        color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
        shimmerPhase: Math.random() * Math.PI * 2,
      }),
    );

    const sparks: FireworkParticle[] = [];

    const spawnFireworkBurst = (cx: number, cy: number, big: boolean) => {
      const count =
        difficulty === 'grandmaster'
          ? big
            ? 64
            : 44
          : difficulty === 'musketeer'
            ? 38
            : 22;
      const primary = cfg.colors[Math.floor(Math.random() * cfg.colors.length)];
      const secondary =
        cfg.colors[Math.floor(Math.random() * cfg.colors.length)];

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
        const ringMult =
          difficulty === 'grandmaster' && i % 3 === 0
            ? 0.55
            : 0.8 + Math.random() * 0.55;
        const speed = (big ? 5.6 : 4.2) * ringMult;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.6,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.65,
          color: i % 2 === 0 ? primary : secondary,
          size: (big ? 3.2 : 2.4) + Math.random() * 2.0,
          sparkle: difficulty === 'grandmaster' || i % 3 === 0,
        });
      }
    };

    // Immediate opening celebratory bursts on mount / replay trigger!
    spawnFireworkBurst(width * 0.2, height * 0.26, difficulty !== 'squire');
    spawnFireworkBurst(width * 0.8, height * 0.24, difficulty !== 'squire');
    if (difficulty === 'grandmaster') {
      spawnFireworkBurst(width * 0.5, height * 0.16, true);
    }

    let lastTime = performance.now();
    let burstTimer = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      burstTimer += dt * 1000;

      ctx.clearRect(0, 0, width, height);

      // Rotating imperial golden sunburst behind the victory crest (Musketeer & Grandmaster)
      if (cfg.showSunburst && Number.isFinite(width) && Number.isFinite(height)) {
        const cx = width * 0.5;
        const cy = height * 0.48;
        const maxR = Math.max(width, height) * 0.72;
        const rays = difficulty === 'grandmaster' ? 18 : 12;
        const rot = now * (difficulty === 'grandmaster' ? 0.00028 : 0.00018);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let i = 0; i < rays; i++) {
          const a0 = (i / rays) * Math.PI * 2;
          const a1 = a0 + (Math.PI / rays) * 0.55;
          const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, Math.max(20, maxR));
          grad.addColorStop(
            0,
            difficulty === 'grandmaster'
              ? 'rgba(253, 224, 71, 0.22)'
              : 'rgba(251, 191, 36, 0.14)',
          );
          grad.addColorStop(
            0.55,
            difficulty === 'grandmaster'
              ? 'rgba(52, 211, 153, 0.06)'
              : 'rgba(251, 191, 36, 0.03)',
          );
          grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, Math.max(0, maxR), a0, a1);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Launch periodic side & upper fireworks bursts
      if (burstTimer >= cfg.fireworkIntervalMs) {
        burstTimer = 0;
        const side = Math.random() > 0.5 ? 1 : -1;
        const fx =
          side < 0
            ? width * (0.08 + Math.random() * 0.22)
            : width * (0.7 + Math.random() * 0.22);
        const fy = height * (0.14 + Math.random() * 0.36);
        spawnFireworkBurst(fx, fy, difficulty === 'grandmaster');
      }

      // Update & draw firework sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * (dt * 60);
        p.y += p.vy * (dt * 60);
        p.vx *= 0.972;
        p.vy = p.vy * 0.972 + 0.075 * (dt * 60);

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        const twinkle = p.sparkle
          ? 0.55 + Math.abs(Math.sin(now * 0.025 + i)) * 0.45
          : 1;
        const rad = Math.max(0.2, p.size * alpha);

        ctx.globalAlpha = alpha * twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw fluttering metallic confetti ribbons
      for (let i = 0; i < confetti.length; i++) {
        const c = confetti[i];
        c.y += c.vy * (dt * 60);
        c.x += (c.vx + Math.sin(now * 0.002 + c.shimmerPhase) * 0.7) * (dt * 60);
        c.rot += c.vRot * (dt * 60);

        if (c.y > height + 24) {
          c.y = -18;
          c.x = Math.random() * width;
        }
        if (c.x < -20) c.x = width + 20;
        if (c.x > width + 20) c.x = -20;

        const flipScale = Math.cos(now * 0.006 + c.shimmerPhase);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.scale(1, Math.max(0.2, Math.abs(flipScale)));
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [difficulty, burstTrigger, cfg]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
