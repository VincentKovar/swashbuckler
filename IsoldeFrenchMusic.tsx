// tslint:disable
/* eslint-disable */
import {useEffect, useRef, useState} from 'react';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface IsoldeFrenchMusicProps {
  readonly isPlaying: boolean;
  readonly isMuted?: boolean;
  readonly volume?: number;
  readonly isPhase2?: boolean;
}

// 8-bar Parisian Swashbuckler Musette progression in D Minor:
// Dm -> Gm -> C7 -> F -> Dm -> Bb -> E7/G# -> A7
const BARS: readonly {
  readonly root: number;
  readonly fifth: number;
  readonly chord: readonly [number, number, number];
}[] = [
  {root: 38, fifth: 45, chord: [53, 57, 62]}, // Bar 1: Dm
  {root: 43, fifth: 38, chord: [55, 58, 62]}, // Bar 2: Gm
  {root: 36, fifth: 43, chord: [52, 55, 58]}, // Bar 3: C7
  {root: 41, fifth: 36, chord: [53, 57, 60]}, // Bar 4: F
  {root: 38, fifth: 45, chord: [53, 57, 62]}, // Bar 5: Dm
  {root: 34, fifth: 41, chord: [53, 58, 62]}, // Bar 6: Bb
  {root: 40, fifth: 47, chord: [52, 56, 59]}, // Bar 7: E7 (Parisian minor tension)
  {root: 33, fifth: 40, chord: [52, 55, 57]}, // Bar 8: A7
];

// Sweeping, lyrical 8-bar 3/4 Musette Accordion melody (6 eighth-note steps per bar)
// Phrased with natural breathing room, expressive turns, and adventurous leaps
const ACCORDION_MELODY: readonly (readonly ({
  midi: number;
  durSteps: number;
  vel: number;
} | null)[])[] = [
  // Bar 1 (Dm): Heroic pickup D5 -> A4 -> F4
  [
    {midi: 69, durSteps: 2, vel: 0.88}, // A4
    null,
    {midi: 74, durSteps: 2, vel: 0.96}, // D5
    null,
    {midi: 72, durSteps: 2, vel: 0.86}, // C5
    null,
  ],
  // Bar 2 (Gm): Flowing Parisian turn Bb4 -> G4 -> A4 -> Bb4
  [
    {midi: 70, durSteps: 3, vel: 0.94}, // Bb4
    null,
    null,
    {midi: 67, durSteps: 1, vel: 0.8}, // G4
    {midi: 69, durSteps: 1, vel: 0.84}, // A4
    {midi: 70, durSteps: 1, vel: 0.88}, // Bb4
  ],
  // Bar 3 (C7): Adventurous lift C5 -> Bb4 -> G4
  [
    {midi: 72, durSteps: 2, vel: 0.92}, // C5
    null,
    {midi: 70, durSteps: 2, vel: 0.86}, // Bb4
    null,
    {midi: 67, durSteps: 2, vel: 0.84}, // G4
    null,
  ],
  // Bar 4 (F): Warm lyrical breath A4 (held 4 steps) -> G4 -> A4
  [
    {midi: 69, durSteps: 4, vel: 0.92}, // A4
    null,
    null,
    null,
    {midi: 67, durSteps: 1, vel: 0.78}, // G4
    {midi: 69, durSteps: 1, vel: 0.84}, // A4
  ],
  // Bar 5 (Dm): Soaring high phrase D5 -> F5 -> E5 -> D5
  [
    {midi: 74, durSteps: 2, vel: 0.94}, // D5
    null,
    {midi: 77, durSteps: 2, vel: 1.0}, // F5 crest
    null,
    {midi: 76, durSteps: 1, vel: 0.9}, // E5
    {midi: 74, durSteps: 1, vel: 0.86}, // D5
  ],
  // Bar 6 (Bb): Expressive musette cascade D5 -> C5 -> Bb4 -> A4
  [
    {midi: 74, durSteps: 2, vel: 0.9}, // D5
    null,
    {midi: 72, durSteps: 1, vel: 0.84}, // C5
    {midi: 70, durSteps: 1, vel: 0.86}, // Bb4
    {midi: 69, durSteps: 2, vel: 0.88}, // A4
    null,
  ],
  // Bar 7 (E7): Dramatic French bittersweet tension G#4 -> B4 -> E5 -> D5
  [
    {midi: 68, durSteps: 2, vel: 0.92}, // G#4
    null,
    {midi: 71, durSteps: 2, vel: 0.9}, // B4
    null,
    {midi: 76, durSteps: 1, vel: 0.94}, // E5
    {midi: 74, durSteps: 1, vel: 0.88}, // D5
  ],
  // Bar 8 (A7): Gallant cadence C#5 -> A4 (breath before loop)
  [
    {midi: 73, durSteps: 3, vel: 0.95}, // C#5
    null,
    null,
    {midi: 69, durSteps: 3, vel: 0.84}, // A4
    null,
    null,
  ],
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Bespoke Procedural Web Audio French Musette Swashbuckler Soundtrack for
 * Duchess Isolde (Bout 2 — Moonlit Medieval Alley).
 *
 * Acoustic Parisian Waltz / Manouche duel theme at a warm, breathing 3/4 tempo:
 * - Warm Musette Accordion with gentle dual-reed vibrato
 * - Acoustic Nylon Guitar off-beat strums ("boom-chuck-chuck")
 * - Upright Pizzicato Cello bass & soft bowed string swells
 * - Soft acoustic brush percussion (intensifies subtly in Phase II)
 */
export function IsoldeFrenchMusic({
  isPlaying,
  isMuted = false,
  volume = 0.22,
  isPhase2 = false,
}: IsoldeFrenchMusicProps) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const alleySendRef = useRef<GainNode | null>(null);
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
      comp.threshold.setValueAtTime(-15, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(3.5, ctx.currentTime);
      comp.attack.setValueAtTime(0.01, ctx.currentTime);
      comp.release.setValueAtTime(0.24, ctx.currentTime);

      masterGain.connect(comp);
      comp.connect(ctx.destination);

      // Warm cobblestone courtyard room ambience (soft, rolled-off high end)
      const alleySend = ctx.createGain();
      alleySend.gain.setValueAtTime(0.24, ctx.currentTime);
      const delayA = ctx.createDelay(1.0);
      delayA.delayTime.setValueAtTime(0.14, ctx.currentTime);
      const delayB = ctx.createDelay(1.0);
      delayB.delayTime.setValueAtTime(0.23, ctx.currentTime);
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.setValueAtTime(1450, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.22, ctx.currentTime);

      alleySend.connect(delayA);
      delayA.connect(delayB);
      delayB.connect(damp);
      damp.connect(feedback);
      feedback.connect(delayA);
      damp.connect(masterGain);

      // Soft brush / acoustic finger-pluck noise buffer
      const noiseLen = Math.floor(ctx.sampleRate * 0.35);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      ctxRef.current = ctx;
      masterGainRef.current = masterGain;
      alleySendRef.current = alleySend;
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

  // Warm French Musette Accordion: rounded triangle + softly filtered reed + gentle bellows vibrato
  const triggerMusetteAccordion = (
    ctx: AudioContext,
    master: GainNode,
    alley: GainNode,
    time: number,
    midi: number,
    durSec: number,
    vel: number,
  ) => {
    const hz = midiToHz(midi);

    // Warm wooden reed formant filter (keeps sound round & non-electronic)
    const formant = ctx.createBiquadFilter();
    formant.type = 'lowpass';
    formant.Q.setValueAtTime(1.1, time);
    formant.frequency.setValueAtTime(1350, time);

    const bellowsGain = ctx.createGain();
    bellowsGain.gain.setValueAtTime(0.001, time);
    // Natural bellows breath swell (~48ms onset)
    bellowsGain.gain.linearRampToValueAtTime(0.165 * vel, time + 0.048);
    bellowsGain.gain.setValueAtTime(0.145 * vel, time + Math.max(0.06, durSec * 0.72));
    bellowsGain.gain.exponentialRampToValueAtTime(0.001, time + durSec + 0.08);

    formant.connect(bellowsGain);
    bellowsGain.connect(master);
    bellowsGain.connect(alley);

    // Gentle bellows vibrato LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(5.1, time);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0, time);
    lfoDepth.gain.linearRampToValueAtTime(3.2, time + 0.14);
    lfo.connect(lfoDepth);
    lfo.start(time);
    lfo.stop(time + durSec + 0.12);

    // Dual slightly detuned warm reeds (classic Parisian musette shimmer without synth harshness)
    const reeds: readonly {type: OscillatorType; detune: number; amp: number}[] =
      [
        {type: 'triangle', detune: -5, amp: 0.72},
        {type: 'triangle', detune: 5, amp: 0.72},
        {type: 'sawtooth', detune: 0, amp: 0.2}, // subtle reed overtone, rounded by 1350Hz LP
      ];

    reeds.forEach((r) => {
      const osc = ctx.createOscillator();
      osc.type = r.type;
      osc.frequency.setValueAtTime(hz, time);
      osc.detune.setValueAtTime(r.detune, time);
      lfoDepth.connect(osc.detune);

      const rg = ctx.createGain();
      rg.gain.setValueAtTime(r.amp, time);
      osc.connect(rg);
      rg.connect(formant);
      osc.start(time);
      osc.stop(time + durSec + 0.12);
    });
  };

  // Warm Pizzicato Upright Cello Bass (Beats 1 of each bar)
  const triggerUprightCello = (
    ctx: AudioContext,
    master: GainNode,
    alley: GainNode,
    time: number,
    midi: number,
    vel: number,
  ) => {
    const hz = midiToHz(midi);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz * 1.015, time);
    osc.frequency.exponentialRampToValueAtTime(hz, time + 0.045);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(180, time + 0.28);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.32 * vel, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.34);

    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    g.connect(alley);
    osc.start(time);
    osc.stop(time + 0.36);
  };

  // Acoustic Nylon Guitar "Chuck" Chord Strum (Beats 2 & 3 of 3/4 waltz)
  const triggerNylonGuitarChord = (
    ctx: AudioContext,
    master: GainNode,
    alley: GainNode,
    noiseBuf: AudioBuffer,
    time: number,
    chord: readonly [number, number, number],
    vel: number,
  ) => {
    chord.forEach((midi, idx) => {
      // Slight natural upward strum stagger (9ms per string)
      const strumTime = time + idx * 0.009;
      const hz = midiToHz(midi);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, strumTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1550, strumTime);
      lp.frequency.exponentialRampToValueAtTime(420, strumTime + 0.16);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, strumTime);
      g.gain.linearRampToValueAtTime(0.075 * vel, strumTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, strumTime + 0.17);

      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      g.connect(alley);
      osc.start(strumTime);
      osc.stop(strumTime + 0.19);
    });

    // Soft thumb/nail brush on nylon strings
    const brush = ctx.createBufferSource();
    brush.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, time);
    bp.Q.setValueAtTime(1.2, time);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.032 * vel, time);
    bg.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    brush.connect(bp);
    bp.connect(bg);
    bg.connect(master);
    brush.start(time);
    brush.stop(time + 0.055);
  };

  // Smooth Bowed String Ensemble Pad (warm, slow-attack legato accompaniment)
  const triggerBowedStrings = (
    ctx: AudioContext,
    master: GainNode,
    alley: GainNode,
    time: number,
    chord: readonly [number, number, number],
    durSec: number,
    vel: number,
  ) => {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(880, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.048 * vel, time + durSec * 0.35);
    g.gain.setValueAtTime(0.042 * vel, time + durSec * 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, time + durSec + 0.1);

    lp.connect(g);
    g.connect(master);
    g.connect(alley);

    chord.forEach((midi) => {
      const hz = midiToHz(midi);
      for (const det of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, time);
        osc.detune.setValueAtTime(det, time);
        osc.connect(lp);
        osc.start(time);
        osc.stop(time + durSec + 0.14);
      }
    });
  };

  // Gentle Jazz/Waltz Snare Brush swish for organic 3/4 pulse
  const triggerBrushSwish = (
    ctx: AudioContext,
    master: GainNode,
    noiseBuf: AudioBuffer,
    time: number,
    vel: number,
  ) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, time);
    bp.Q.setValueAtTime(0.9, time);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.042 * vel, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.095);
  };

  // 3/4 Bar Scheduler: 6 eighth-note steps per bar (Beats 1=0, 2=2, 3=4)
  const scheduleStep = (step: number, time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    const alley = alleySendRef.current;
    const noiseBuf = noiseBufRef.current;
    if (!ctx || !master || !alley || !noiseBuf) return;

    const p2 = isPhase2Ref.current;
    // Natural, poised 3/4 waltz tempo: 108 BPM (Phase I) -> 118 BPM (Phase II)
    const stepDur = 60 / (p2 ? 118 : 108) / 2; // eighth-note duration
    const bar = Math.floor(step / 6) % 8;
    const stepInBar = step % 6;
    const barInfo = BARS[bar];

    // 1. BEAT 1: Upright Cello Root + Bowed String Ensemble Swell
    if (stepInBar === 0) {
      triggerUprightCello(ctx, master, alley, time, barInfo.root, 1.0);
      triggerBowedStrings(
        ctx,
        master,
        alley,
        time,
        barInfo.chord,
        stepDur * 6,
        p2 ? 1.15 : 0.85,
      );
    }

    // 2. BEATS 2 & 3: Warm Acoustic Nylon Guitar "Chuck-Chuck" Waltz Strums
    if (stepInBar === 2 || stepInBar === 4) {
      triggerNylonGuitarChord(
        ctx,
        master,
        alley,
        noiseBuf,
        time,
        barInfo.chord,
        stepInBar === 2 ? 0.95 : 0.78,
      );
      triggerBrushSwish(ctx, master, noiseBuf, time, stepInBar === 2 ? 0.8 : 0.65);
    }

    // 3. PHASE II ACCENT: Subtle Cello Fifth Pickup on Beat 3.5 & Light Brush Pulse
    if (p2 && stepInBar === 5) {
      triggerUprightCello(ctx, master, alley, time, barInfo.fifth, 0.58);
      triggerBrushSwish(ctx, master, noiseBuf, time, 0.45);
    }

    // 4. FRENCH MUSETTE ACCORDION LEAD MELODY
    const mel = ACCORDION_MELODY[bar][stepInBar];
    if (mel) {
      triggerMusetteAccordion(
        ctx,
        master,
        alley,
        time,
        mel.midi,
        mel.durSteps * stepDur,
        mel.vel,
      );
      // In Phase II, double select soaring downbeat phrases a warm 3rd or octave softer
      if (p2 && stepInBar === 0) {
        triggerMusetteAccordion(
          ctx,
          master,
          alley,
          time,
          mel.midi + 12,
          mel.durSteps * stepDur,
          mel.vel * 0.36,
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
        const stepSec = 60 / (isPhase2Ref.current ? 118 : 108) / 2;
        nextNoteTimeRef.current += stepSec;
        stepRef.current = (stepRef.current + 1) % 48;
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

export default IsoldeFrenchMusic;
