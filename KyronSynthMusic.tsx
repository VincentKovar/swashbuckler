// tslint:disable
/* eslint-disable */
import {useEffect, useRef, useState} from 'react';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export interface KyronSynthMusicProps {
  readonly isPlaying: boolean;
  readonly isMuted?: boolean;
  readonly volume?: number;
  readonly isPhase2?: boolean;
}

// D Minor / Phrygian sci-fi orbital boss progression (MIDI note numbers)
const BAR_ROOTS = [38, 34, 36, 33] as const; // D2, Bb1, C2, A1
const ARP_CHORDS: readonly (readonly number[])[] = [
  [62, 65, 69, 72, 74, 72, 69, 65], // Dm7
  [58, 62, 65, 69, 70, 69, 65, 62], // Bbmaj7
  [60, 64, 67, 72, 74, 72, 67, 64], // Cadd9
  [57, 61, 64, 69, 73, 69, 64, 61], // A7 (dramatic harmonic turn)
];
const PAD_VOICINGS: readonly (readonly number[])[] = [
  [50, 57, 62], // D3 - A3 - D4
  [46, 53, 58], // Bb2 - F3 - Bb3
  [48, 55, 60], // C3 - G3 - C4
  [45, 52, 61], // A2 - E3 - C#4
];
// Heroic high-register sci-fi lead motif that enters during Phase II Plasma Overdrive
const PHASE2_LEAD: readonly (readonly (number | null)[])[] = [
  [74, null, 77, null, 81, null, 79, 77, 74, null, 72, null, 74, null, null, null],
  [70, null, 74, null, 77, null, 74, null, 70, null, 69, null, 70, null, null, null],
  [72, null, 76, null, 79, null, 81, null, 79, null, 76, null, 74, null, 72, null],
  [73, null, 76, null, 81, null, 85, null, 81, null, 76, null, 73, null, null, null],
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Bespoke Procedural Web Audio Sci-Fi Boss Soundtrack for Commander Kyron
 * (Bout 6 — Orbital Nexus Bridge).
 *
 * Features pulsing octave bass synth, cosmic delay-washed arpeggiator,
 * atmospheric deep-space pad, punchy electronic percussion, and a dynamic
 * tempo + lead synth gear-shift during Phase II Plasma Overdrive.
 */
export function KyronSynthMusic({
  isPlaying,
  isMuted = false,
  volume = 0.22,
  isPhase2 = false,
}: KyronSynthMusicProps) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const delayInputRef = useRef<GainNode | null>(null);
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

  // Listen to Playground platform mute events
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

  // Lazily construct Web Audio graph with compressor + cosmic stereo feedback delay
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
      const targetGain = effectiveMuted ? 0 : clampedVol * 0.95;
      masterGain.gain.setValueAtTime(targetGain, Math.max(0, ctx.currentTime));

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-14, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(5, ctx.currentTime);
      comp.attack.setValueAtTime(0.006, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);

      masterGain.connect(comp);
      comp.connect(ctx.destination);

      // Cosmic orbital echo/delay bus for shimmering arps and lead
      const delayIn = ctx.createGain();
      delayIn.gain.setValueAtTime(0.32, ctx.currentTime);
      const delayNode = ctx.createDelay(1.0);
      delayNode.delayTime.setValueAtTime(0.23, ctx.currentTime);
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2600, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.36, ctx.currentTime);

      delayIn.connect(delayNode);
      delayNode.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delayNode);
      delayFilter.connect(masterGain);

      // Pre-generate 0.5s white-noise buffer for crisp electronic snare & hi-hats
      const noiseLen = Math.floor(ctx.sampleRate * 0.5);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      ctxRef.current = ctx;
      masterGainRef.current = masterGain;
      delayInputRef.current = delayIn;
      noiseBufRef.current = noiseBuf;

      // Autoplay unlock listener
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

  // Schedule one 16th-note step at exact Web Audio clock time
  const scheduleStep = (step: number, time: number) => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    const delayIn = delayInputRef.current;
    const noiseBuf = noiseBufRef.current;
    if (!ctx || !master || !delayIn || !noiseBuf) return;

    const p2 = isPhase2Ref.current;
    const stepDur = 60 / (p2 ? 140 : 126) / 4;
    const bar = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;

    // 1. PUNCHY ELECTRONIC KICK DRUM (4-on-the-floor + syncopated drive in Phase II)
    const isKick =
      stepInBar === 0 ||
      stepInBar === 4 ||
      stepInBar === 8 ||
      stepInBar === 12 ||
      (p2 && stepInBar === 14);
    if (isKick) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p2 ? 148 : 132, time);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
      gain.gain.setValueAtTime(0.42, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
      osc.connect(gain);
      gain.connect(master);
      osc.start(time);
      osc.stop(time + 0.18);
    }

    // 2. CRISP CYBER-SNARE on beats 2 & 4
    if (stepInBar === 4 || stepInBar === 12) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(p2 ? 2200 : 1850, time);
      bp.Q.setValueAtTime(0.9, time);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(p2 ? 0.24 : 0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(master);
      noise.start(time);
      noise.stop(time + 0.15);
    }

    // 3. TIGHT METALLIC HI-HATS (8th notes Phase I, driving 16ths in Phase II)
    if (p2 || stepInBar % 2 === 0) {
      const hat = ctx.createBufferSource();
      hat.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7500, time);
      const gain = ctx.createGain();
      const accent = stepInBar % 4 === 2 ? 0.085 : 0.042;
      gain.gain.setValueAtTime(accent, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      hat.connect(hp);
      hp.connect(gain);
      gain.connect(master);
      hat.start(time);
      hat.stop(time + 0.055);
    }

    // 4. PULSING OCTAVE SAWTOOTH + SUB-BASS SYNTH
    const playBass = p2 || stepInBar % 2 === 0;
    if (playBass) {
      const rootMidi = BAR_ROOTS[bar];
      const octaveBoost = stepInBar % 4 === 2 ? 12 : 0;
      const freq = midiToHz(rootMidi + octaveBoost);

      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(freq, time);

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(midiToHz(rootMidi), time);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.setValueAtTime(p2 ? 6.5 : 4.2, time);
      lp.frequency.setValueAtTime(p2 ? 1500 : 950, time);
      lp.frequency.exponentialRampToValueAtTime(160, time + stepDur * 1.4);

      const gain = ctx.createGain();
      const dur = p2 ? stepDur * 0.92 : stepDur * 1.75;
      gain.gain.setValueAtTime(0.24, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

      saw.connect(lp);
      sub.connect(lp);
      lp.connect(gain);
      gain.connect(master);

      saw.start(time);
      sub.start(time);
      saw.stop(time + dur + 0.02);
      sub.stop(time + dur + 0.02);
    }

    // 5. ORBITAL SHIMMER ARPEGGIATOR (routed to master + cosmic stereo delay)
    const arpNotes = ARP_CHORDS[bar];
    const arpNote = arpNotes[stepInBar % arpNotes.length];
    if (stepInBar % 2 === 0 || p2) {
      const osc = ctx.createOscillator();
      osc.type = stepInBar % 4 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(midiToHz(arpNote), time);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(p2 ? 3600 : 2400, time);
      lp.frequency.exponentialRampToValueAtTime(650, time + stepDur * 1.5);

      const gain = ctx.createGain();
      const peak = p2 ? 0.095 : 0.075;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.65);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(master);
      gain.connect(delayIn);

      osc.start(time);
      osc.stop(time + stepDur * 1.8);
    }

    // 6. DEEP-SPACE ATMOSPHERIC PAD SWELL on beat 1 of each bar
    if (stepInBar === 0) {
      const chord = PAD_VOICINGS[bar];
      const barDur = stepDur * 16;
      for (const midi of chord) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToHz(midi), time);
        osc.detune.setValueAtTime(((midi % 3) - 1) * 7, time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(p2 ? 1200 : 880, time);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.048, time + barDur * 0.25);
        gain.gain.setValueAtTime(0.045, time + barDur * 0.72);
        gain.gain.exponentialRampToValueAtTime(0.001, time + barDur * 0.98);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(master);

        osc.start(time);
        osc.stop(time + barDur);
      }
    }

    // 7. PHASE II PLASMA OVERDRIVE HEROIC LEAD SYNTH MOTIF
    if (p2) {
      const leadMidi = PHASE2_LEAD[bar][stepInBar];
      if (leadMidi !== null) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToHz(leadMidi), time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.setValueAtTime(3.2, time);
        lp.frequency.setValueAtTime(4200, time);
        lp.frequency.exponentialRampToValueAtTime(1400, time + stepDur * 2.2);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.115, time + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 2.4);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(master);
        gain.connect(delayIn);

        osc.start(time);
        osc.stop(time + stepDur * 2.5);
      }
    }
  };

  // Start / stop lookahead sequencer when isPlaying toggles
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
      // Recover cleanly if tab was backgrounded
      if (nextNoteTimeRef.current < curCtx.currentTime - 0.15) {
        nextNoteTimeRef.current = curCtx.currentTime + 0.04;
      }
      const lookahead = 0.12;
      while (nextNoteTimeRef.current < curCtx.currentTime + lookahead) {
        scheduleStep(stepRef.current, nextNoteTimeRef.current);
        const stepSec = 60 / (isPhase2Ref.current ? 140 : 126) / 4;
        nextNoteTimeRef.current += stepSec;
        stepRef.current = (stepRef.current + 1) % 64;
      }
    }, 25);

    return () => {
      clearScheduler();
    };
  }, [isPlaying]);

  // Smooth volume & mute synchronization (no clicks/zipper noise)
  useEffect(() => {
    const ctx = ctxRef.current;
    const master = masterGainRef.current;
    if (!ctx || !master || ctx.state === 'closed') return;
    const target = effectiveMuted ? 0 : clampedVol * 0.95;
    master.gain.setTargetAtTime(target, Math.max(0, ctx.currentTime), 0.02);
  }, [effectiveMuted, clampedVol]);

  // Suspend when browser tab goes hidden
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

  // Full cleanup on unmount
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

export default KyronSynthMusic;
