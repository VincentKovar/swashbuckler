import React from 'react';
import type {AttackLine} from './types';

interface TutorialStep {
  title: string;
  /** Attack the opponent makes during this lesson. */
  line: AttackLine;
  feint: boolean;
  /** No attacks: the player drains and recovers Breath. */
  breath?: boolean;
  keys: string;
  touch: string;
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {title: 'High guard', line: 'overhead', feint: false,
    keys: 'He lifts his sword overhead. Press W to block it.',
    touch: 'He lifts his sword overhead. Swipe up to block it.'},
  {title: 'Left guard', line: 'rightFlank', feint: false,
    keys: 'He sweeps in from your left. Press A to block it.',
    touch: 'He sweeps in from your left. Swipe left to block it.'},
  {title: 'Right guard', line: 'leftFlank', feint: false,
    keys: 'He sweeps in from your right. Press D to block it.',
    touch: 'He sweeps in from your right. Swipe right to block it.'},
  {title: 'Step back', line: 'thrust', feint: false,
    keys: 'He lunges straight at you. Press S to step back.',
    touch: 'He lunges straight at you. Swipe down to step back.'},
  {title: 'Riposte', line: 'overhead', feint: false,
    keys: 'Block with W, then strike: press Space, or click the gold ring.',
    touch: 'Swipe up to block, then tap the gold ring to strike.'},
  {title: 'Feint', line: 'overhead', feint: true,
    keys: 'He will change direction mid-swing. Wait for the change, then block the new side.',
    touch: 'He will change direction mid-swing. Wait for the change, then block the new side.'},
  {title: 'Breath', line: 'overhead', feint: false, breath: true,
    keys: 'Holding a guard costs Breath. Hold W until the green bar is half empty, then let go and recover. In a duel, early blocks, step-backs and wild swings cost Breath too. Run out and you stagger. Stay above 75% for stronger ripostes.',
    touch: 'Holding a guard costs Breath. Swipe up and hold until the green bar is half empty, then let go and recover. In a duel, early blocks, step-backs and wild swings cost Breath too. Run out and you stagger. Stay above 75% for stronger ripostes.'},
];

/** Instruction card shown during the tutorial. */
export function TutorialCard({step, touch}: {step: number; touch: boolean}) {
  const lesson = TUTORIAL_STEPS[step];
  if (!lesson) return null;
  return (
    <div
      data-testid="tutorial-card"
      className={`absolute inset-x-0 z-20 flex justify-center px-4 pointer-events-none ${
        touch ? 'top-28' : 'bottom-[18vh]'
      }`}>
      <div className="max-w-sm px-4 py-2 rounded-lg bg-zinc-950/85 border border-amber-300/80 text-center shadow-2xl">
        <div className="text-[10px] font-black tracking-[0.2em] text-amber-300 uppercase">
          Lesson {step + 1} of {TUTORIAL_STEPS.length} · {lesson.title}
        </div>
        <div className="text-sm text-amber-50 leading-snug">
          {touch ? lesson.touch : lesson.keys}
        </div>
      </div>
    </div>
  );
}
