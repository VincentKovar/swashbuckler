// tslint:disable
/* eslint-disable */
import {useEffect, useRef, useState} from 'react';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface KaelNordicMusicProps {
  readonly isPlaying: boolean;
  readonly isMuted?: boolean;
  readonly volume?: number;
  readonly isPhase2?: boolean;
}

// D Phrygian / Nordic Dark Minor horn & drone voicings (MIDI note numbers)
const DRONE_ROOTS = [38, 38, 39, 36] as const; // D2, D2, Eb2, C2

// Ominous low Gjallarhorn / Lur horn phrases across 4 bars (16th-note grid)
const LOW_HORN_PHRASES: readonly (readonly ({midi: number; durSteps: number; vel: number} | null)[])[] =
  [
    // Bar 1: Deep D2 war-horn blast + menacing half-step drop to Eb2
    [
      {midi: 38, durSteps: 7, vel: 0.95},
      null, null, null, null, null, null, null,
      {midi: 41, durSteps: 3, vel: 0.78}, // F2
      null, null, null,
      {midi: 39, durSteps: 4, vel: 0.88}, // Eb2
      null, null, null,
    ],
    // Bar 2: Answering heavy horn blast on D2 & F2 -> D2
    [
      {midi: 38, durSteps: 6, vel: 0.9},
      null, null, null, null, null,
      {midi: 45, durSteps: 3, vel: 0.82}, // A2
      null, null, null,
      {midi: 41, durSteps: 3, vel: 0.85}, // F2
      null, null, null,
      {midi: 38, durSteps: 2, vel: 0.75},
      null,
    ],
    // Bar 3: Ominous dark Phrygian surge (Eb2 -> G2 -> F2)
    [
      {midi: 39, durSteps: 6, vel: 0.92}, // Eb2
      null, null, null, null, null,
      {midi: 43, durSteps: 4, vel: 0.86}, // G2
      null, null, null,
      {midi: 41, durSteps: 4, vel: 0.84}, // F2
      null, null, null,
      null, null,
    ],
    // Bar 4: Menacing turnaround (C2 -> A1 -> D2 call)
    [
      {midi: 36, durSteps: 4, vel: 0.86}, // C2
      null, null, null,
      {midi: 33, durSteps: 5, vel: 0.94}, // A1 deep growl
      null, null, null, null, null,
      {midi: 39, durSteps: 3, vel: 0.85}, // Eb2
      null, null, null,
      null, null,
    ],
  ];

// Phase II ("Frost Tempest") upper battle-horn calls echoing across the glacier
const PHASE2_BATTLE_HORNS: readonly (readonly ({midi: number; durSteps: number} | null)[])[] =
  [
    [
      {midi: 50, durSteps: 5}, null, null, null, null, null,
      {midi: 53, durSteps: 3}, null, null, null,
      {midi: 51, durSteps: 4}, null, null, null, null, null,
    ],
    [
      {midi: 50, durSteps: 4}, null, null, null,
      {midi: 57, durSteps: 4}, null, null, null,
      {midi: 53, durSteps: 3}, null, null, null,
      {midi: 50, durSteps: 3}, null, null, null,
    ],
    [
      {midi: 51, durSteps: 5}, null, null, null, null, null,
      {midi: 55, durSteps: 4}, null, null, null,
      {midi: 53, durSteps: 4}, null, null, null, null, null,
    ],
    [
      {midi: 58, durSteps: 3}, null, null, null, // Bb3 urgent cry
      {midi: 57, durSteps: 5}, null, null, null, null, null,
      {midi: 51, durSteps: 4}, null, null, null, null, null,
    ],
  ];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Bespoke Procedural Web Audio Nordic Battle Soundtrack for Warden Kael
 * (Bout 5 — Icy Caverns).
 *
 * Slower, heavier, and more ominous than Titan Clash: built around colossal
 * hide war-drums, rolling tribal tom cadences, frozen iron anvil strikes, and
 * resonant bronze Gjallarhorn blasts echoing through icy cathedral arches.
 */
export function KaelNordicMusic({
  isPlaying,
  isMuted = false,
  volume = 0.22,
  isPhase2 = false,
}: KaelNordicMusicProps) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const cavernSendRef = useRef<GainNode | null>(null);
  const noiseBufRef = useRef<AudioBuffer | null>(null);
  const timerRef = useRef<number | null>(null);
  const unlockCleanupRef = useRef<(() => void) | null>(null);

  const stepRef = useRef(0);
  const nextNoteTimeRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const isPhase2Ref = useRef(isPhase2);
  const [platformMuted, setPlatformMuted] = useState(false);

  const effectiveMuted = isMuted || platformMuted;
  const clampedVol = Number.isFinite(volume)
    ? Math.max(0, Math.min(1, volume))
    : 0.22;

  isPlayingRef.current = isPlaying;
  isPhase2Ref.current = isPhase2;

  useEffect(() => {
    const handlePlatformMute = (e: Event) => {
      const customEvent = e as CustomEvent<{muted: boolean}>;
      if (typeof customEvent.detail?.muted === 'boolean') {
        setPlatformMuted(customEvent.detail.muted);
      }
    };
    window.addEventListener('playground-mute', handlePlatformMute);
    return () => {
      window.removeEventListener('playground-mute', handlePlatformMute);
    };
  }, []);

  const ensureAudioGraph = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (ctxRef.current && ctxRef.current.state !== 'closed') {
      return ctxRef.current;
    }

    const AudioCtxClass =
      window.AudioContext ||
      (window as WindowWithWebkitAudio).webkitAudioContext;
    if (!AudioCtxClass) return null;

    try {
      const ctx = new AudioCtxClass();
      const masterGain = ctx.createGain();
      const targetGain = effectiveMuted ? 0 : clampedVol * 0.98;
      masterGain.gain.setValueAtTime(targetGain, Math.max(0, ctx.currentTime));

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-13, ctx.currentTime);
      comp.knee.setValueAtTime(16, ctx.currentTime);
      comp.ratio.setValueAtTime(5, ctx.currentTime);
      comp.attack.setValueAtTime(0.005, ctx.currentTime);
      comp.release.setValueAtTime(0.22, ctx.currentTime);

      masterGain.connect(comp);
      comp.connect(ctx.destination);

      // Deep glacial cavern echo bus for booming drums, anvil clangs & horn blasts
      const cavernSend = ctx.createGain();
      cavernSend.gain.setValueAtTime(0.38, ctx.currentTime);
      const delayA = ctx.createDelay(1.2);
      delayA.delayTime.setValueAtTime(0.31, ctx.currentTime);
      const delayB = ctx.createDelay(1.2);
      delayB.delayTime.setValueAtTime(0.47, ctx.currentTime);
      const dampFilter = ctx.createBiquadFilter();
      dampFilter.type = 'lowpass';
      dampFilter.frequency.setValueAtTime(1750, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.42, ctx.currentTime);

      cavernSend.connect(delayA);
      delayA.connect(delayB);
      delayB.connect(dampFilter);
      dampFilter.connect(feedback);
      feedback.connect(delayA);
      dampFilter.connect(masterGain);

      // Warm drum-skin / frost-wind noise buffer
      const noiseLen = Math.floor(ctx.sampleRate * 0.8);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      ctxRef.current = ctx;
      masterGainRef.current = masterGain;
      cavernSendRef.current = cavernSend;
      noiseBufRef.current = noiseBuf;

      const unlock = () => {
        if (ctx.state === 'suspended' && isPlayingRef.current) {
          void ctx.resume().catch(() => {});
        }
        if (ctx.state === 'running') {
          cleanupUnlock();
        }
      };
      const cleanupUnlock = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      unlockCleanupRef.current = cleanupUnlock;
      window.addEventListener('pointerdown', unlock, {passive: true});
      window.addEventListener('keydown', unlock, {passive: true});
      window.addEventListener('touchstart', unlock, {passive: true});

      return ctx;
    } catch {
      return null;
    }
  };

  // Colossal Nordic hide war-drum (deep thud + skin slap + cavern echo)
  const triggerGreatWarDrum = (
    ctx: AudioContext,
    master: GainNode,
    cavern: GainNode,
    noiseBuf: AudioBuffer,
    time: number,
    vel: number,
  ) => {
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(108, time);
    bodyOsc.frequency.exponentialRampToValueAtTime(42, time + 0.14);
    bodyOsc.frequency.exponentialRampToValueAtTime(34, time + 0.34);

    const thumpOsc = ctx.createOscillator();
    thumpOsc.type = 'triangle';
    thumpOsc.frequency.setValueAtTime(135, time);
    thumpOsc.frequency.exponentialRampToValueAtTime(48, time + 0.09);

    const drumGain = ctx.createGain();
    drumGain.gain.setValueAtTime(0.001, time);
    drumGain.gain.linearRampToValueAtTime(0.56 * vel, time + 0.008);
    drumGain.gain.exponentialRampToValueAtTime(0.001, time + 0.38);

    bodyOsc.connect(drumGain);
    thumpOsc.connect(drumGain);
    drumGain.connect(master);
    drumGain.connect(cavern);

    bodyOsc.start(time);
    thumpOsc.start(time);
    bodyOsc.stop(time + 0.4);
    thumpOsc.stop(time + 0.25);

    // Hide-leather beater transient
    const slap = ctx.createBufferSource();
    slap.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, time);
    bp.Q.setValueAtTime(1.1, time);
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.24 * vel, time);
    slapGain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

    slap.connect(bp);
    bp.connect(slapGain);
    slapGain.connect(master);
    slapGain.connect(cavern);
    slap.start(time);
    slap.stop(time + 0.1);
  };

  // Tribal mid/high hide tom drum for heavy Nordic war-cadences
  const triggerTribalTom = (
    ctx: AudioContext,
    master: GainNode,
    cavern: GainNode,
    noiseBuf: AudioBuffer,
    time: number,
    pitchStart: number,
    pitchEnd: number,
    vel: number,
  ) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchStart, time);
    osc.frequency.exponentialRampToValueAtTime(pitchEnd, time + 0.14);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32 * vel, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(g);
    g.connect(master);
    g.connect(cavern);
    osc.start(time);
    osc.stop(time + 0.24);

    // Crisp rawhide stick impact
    const stick = ctx.createBufferSource();
    stick.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, time);
    bp.Q.setValueAtTime(1.4, time);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.14 * vel, time);
    sg.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
    stick.connect(bp);
    bp.connect(sg);
    sg.connect(master);
    stick.start(time);
    stick.stop(time + 0.065);
  };

  // Resonant iron shield / anvil clang echoing through icy caverns
  const triggerIronAnvil = (
    ctx: AudioContext,
    master: GainNode,
    cavern: GainNode,
    time: number,
    vel: number,
  ) => {
    const partials = [485, 762, 1188];
    partials.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, time);

      const g = ctx.createGain();
      const peak = (idx === 0 ? 0.11 : idx === 1 ? 0.075 : 0.04) * vel;
      g.gain.setValueAtTime(peak, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + (0.28 - idx * 0.05));

      osc.connect(g);
      g.connect(master);
      g.connect(cavern);
      osc.start(time);
      osc.stop(time + 0.32);
    });
  };

  // Ominous bronze Nordic war-horn (Gjallarhorn / Lur) blast with brass lip-swell
  const triggerNordicHorn = (
    ctx: AudioContext,
    master: GainNode,
    cavern: GainNode,
    time: number,
    midi: number,
    durSec: number,
    vel: number,
    brightCut: number,
  ) => {
    const baseHz = midiToHz(midi);
    const detunes = [-8, 0, 7];

    const hornBus = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.setValueAtTime(2.6, time);
    lp.frequency.setValueAtTime(240, time);
    // Brass flare swell on attack
    lp.frequency.exponentialRampToValueAtTime(brightCut, time + Math.min(0.18, durSec * 0.35));
    lp.frequency.exponentialRampToValueAtTime(brightCut * 0.45, time + durSec);

    hornBus.gain.setValueAtTime(0.001, time);
    hornBus.gain.linearRampToValueAtTime(0.24 * vel, time + Math.min(0.11, durSec * 0.25));
    hornBus.gain.setValueAtTime(0.21 * vel, time + durSec * 0.72);
    hornBus.gain.exponentialRampToValueAtTime(0.001, time + durSec + 0.14);

    hornBus.connect(lp);
    lp.connect(master);
    lp.connect(cavern);

    detunes.forEach((det) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      // Authentic brass pitch scoop up into sustained note
      osc.frequency.setValueAtTime(baseHz * 0.965, time);
      osc.frequency.exponentialRampToValueAtTime(baseHz, time + 0.09);
      osc.detune.setValueAtTime(det, time);
      osc.connect(hornBus);
      osc.start(time);
      osc.stop(time + durSec + 0.18);
    });

    // Sub-brass fifth overtone / fundamental weight
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(baseHz * 0.5, time);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, time);
    subGain.gain.linearRampToValueAtTime(0.14 * vel, time + 0.08);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + durSec + 0.12);
    sub.connect(subGain);
    subGain.connect(master);
    sub.start(time);
    sub.stop(time + durSec + 0.15);
  };

  // Schedule one 16th-note step at exact Web Audio clock time
  const scheduleStep = (step: number, time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    const cavern = cavernSendRef.current;
    const noiseBuf = noiseBufRef.current;
    if (!ctx || !master || !cavern || !noiseBuf) return;

    const p2 = isPhase2Ref.current;
    // Deliberately slower & heavier than Titan Clash (84 BPM Phase I, 94 BPM Phase II)
    const stepDur = 60 / (p2 ? 94 : 84) / 4;
    const bar = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;

    // 1. COLOSSAL NORDIC GREAT WAR-DRUM CADENCE
    // Heavy plodding beat + syncopated heartbeat double-hits
    const isGreatDrum =
      stepInBar === 0 ||
      stepInBar === 3 ||
      stepInBar === 8 ||
      stepInBar === 11 ||
      (p2 && (stepInBar === 6 || stepInBar === 14));
    if (isGreatDrum) {
      const vel =
        stepInBar === 0 || stepInBar === 8
          ? 1.0
          : stepInBar === 3 || stepInBar === 11
            ? 0.78
            : 0.7;
      triggerGreatWarDrum(ctx, master, cavern, noiseBuf, time, vel);
    }

    // 2. DRIVING TRIBAL TOM BATTERY (more percussive & relentless, with bar-4 roll fills)
    const isRollFill = bar === 3 && stepInBar >= 12;
    if (isRollFill) {
      const fillPitch = 195 - (stepInBar - 12) * 18;
      triggerTribalTom(
        ctx,
        master,
        cavern,
        noiseBuf,
        time,
        fillPitch,
        fillPitch * 0.55,
        0.72 + (stepInBar - 12) * 0.08,
      );
    } else if (
      stepInBar === 2 ||
      stepInBar === 4 ||
      stepInBar === 6 ||
      stepInBar === 10 ||
      stepInBar === 12 ||
      stepInBar === 14 ||
      (p2 && stepInBar % 2 === 1)
    ) {
      const highTom = stepInBar === 4 || stepInBar === 12;
      triggerTribalTom(
        ctx,
        master,
        cavern,
        noiseBuf,
        time,
        highTom ? 182 : 146,
        highTom ? 96 : 78,
        highTom ? 0.92 : p2 ? 0.65 : 0.54,
      );
    }

    // 3. FROZEN IRON ANVIL / SHIELD STRIKE on ominous beats (beat 2.5 & bar turnarounds)
    if (stepInBar === 6 || (p2 && stepInBar === 14)) {
      triggerIronAnvil(ctx, master, cavern, time, stepInBar === 6 ? 0.82 : 0.6);
    }

    // 4. OMINOUS LOW NORDIC DRONE FIFTH (per bar)
    if (stepInBar === 0) {
      const rootMidi = DRONE_ROOTS[bar];
      const barDur = stepDur * 16;
      for (const offset of [0, 7]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToHz(rootMidi + offset), time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(p2 ? 420 : 310, time);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(offset === 0 ? 0.085 : 0.048, time + barDur * 0.18);
        g.gain.setValueAtTime(offset === 0 ? 0.078 : 0.042, time + barDur * 0.78);
        g.gain.exponentialRampToValueAtTime(0.001, time + barDur * 0.99);

        osc.connect(lp);
        lp.connect(g);
        g.connect(master);
        osc.start(time);
        osc.stop(time + barDur);
      }
    }

    // 5. OMINOUS BRONZE GJALLARHORN BLASTS
    const lowHorn = LOW_HORN_PHRASES[bar][stepInBar];
    if (lowHorn) {
      triggerNordicHorn(
        ctx,
        master,
        cavern,
        time,
        lowHorn.midi,
        lowHorn.durSteps * stepDur,
        lowHorn.vel,
        p2 ? 1550 : 1200,
      );
    }

    // 6. PHASE II "FROST TEMPEST" UPPER WAR-HORNS
    if (p2) {
      const upperHorn = PHASE2_BATTLE_HORNS[bar][stepInBar];
      if (upperHorn) {
        triggerNordicHorn(
          ctx,
          master,
          cavern,
          time,
          upperHorn.midi,
          upperHorn.durSteps * stepDur,
          0.74,
          1950,
        );
      }
    }
  };

  useEffect(() => {
    const clearScheduler = () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    if (!isPlaying) {
      clearScheduler();
      const ctx = ctxRef.current;
      if (ctx && ctx.state === 'running') {
        void ctx.suspend().catch(() => {});
      }
      return;
    }

    const ctx = ensureAudioGraph();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    nextNoteTimeRef.current = Math.max(
      ctx.currentTime + 0.04,
      nextNoteTimeRef.current,
    );

    clearScheduler();
    timerRef.current = window.setInterval(() => {
      const curCtx = ctxRef.current;
      if (!curCtx || !isPlayingRef.current || curCtx.state !== 'running') {
        return;
      }
      if (nextNoteTimeRef.current < curCtx.currentTime - 0.15) {
        nextNoteTimeRef.current = curCtx.currentTime + 0.04;
      }
      const lookahead = 0.12;
      while (nextNoteTimeRef.current < curCtx.currentTime + lookahead) {
        scheduleStep(stepRef.current, nextNoteTimeRef.current);
        const stepSec = 60 / (isPhase2Ref.current ? 94 : 84) / 4;
        nextNoteTimeRef.current += stepSec;
        stepRef.current = (stepRef.current + 1) % 64;
      }
    }, 25);

    return () => {
      clearScheduler();
    };
  }, [isPlaying]);

  useEffect(() => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master || ctx.state === 'closed') return;
    const target = effectiveMuted ? 0 : clampedVol * 0.98;
    master.gain.setTargetAtTime(target, Math.max(0, ctx.currentTime), 0.02);
  }, [effectiveMuted, clampedVol]);

  useEffect(() => {
    const onVis = () => {
      const ctx = ctxRef.current;
      if (!ctx || ctx.state === 'closed') return;
      if (document.hidden) {
        if (ctx.state === 'running') void ctx.suspend().catch(() => {});
      } else if (isPlayingRef.current && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (unlockCleanupRef.current) {
        unlockCleanupRef.current();
        unlockCleanupRef.current = null;
      }
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
        masterGainRef.current = null;
      }
    };
  }, []);

  return null;
}

export default KaelNordicMusic;
