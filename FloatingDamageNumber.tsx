// tslint:disable
/* eslint-disable */
import {Html} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import React, {useImperativeHandle, useRef, useState} from 'react';
import type * as THREE from 'three';

export interface FloatingDamageNumber {
  id: number;
  text: string;
  subtext?: string;
  kind: 'crit' | 'riposte' | 'chip' | 'parried';
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  riseY: number;
}

export interface FloatingDamageSystemHandle {
  spawn: (
    text: string,
    kind: 'crit' | 'riposte' | 'chip' | 'parried',
    origin: [number, number, number],
    subtext?: string,
  ) => void;
}

let nextDamageId = 1;

/**
 * World-Space Floating Damage Numbers & Combat Floating Callouts
 * (CRIT! -65, QUICK RIPOSTE -45, GLANCE -8, PARRIED!)
 * Animated smoothly at 60fps via Three.js Group & DOM element refs inside useFrame.
 */
export const FloatingDamageLayer = React.forwardRef(
  function FloatingDamageLayer(
    props: {visible: boolean},
    ref: React.Ref<FloatingDamageSystemHandle>,
  ) {
    const {visible} = props;
    const [items, setItems] = useState<FloatingDamageNumber[]>([]);
    const itemsRef = useRef<FloatingDamageNumber[]>([]);
    const groupRefs = useRef<Map<number, THREE.Group>>(new Map());
    const cardRefs = useRef<Map<number, HTMLDivElement>>(new Map());

    useImperativeHandle(
      ref,
      () => ({
        spawn: (text, kind, origin, subtext) => {
          if (!visible) return;
          const newItem: FloatingDamageNumber = {
            id: nextDamageId++,
            text,
            subtext,
            kind,
            x: origin[0] + (Math.random() - 0.5) * 0.12,
            y: origin[1] + 0.05,
            z: origin[2] + 0.15,
            age: 0,
            maxAge: kind === 'crit' ? 0.95 : 0.78,
            riseY: 0,
          };
          // Keep at most 6 concurrent popups to avoid visual clutter
          const nextList = [...itemsRef.current.slice(-5), newItem];
          itemsRef.current = nextList;
          setItems(nextList);
        },
      }),
      [visible],
    );

    useFrame((_, delta) => {
      if (itemsRef.current.length === 0) return;
      const dt = Math.min(delta, 0.05);
      let expired = false;
      const surviving: FloatingDamageNumber[] = [];

      for (let i = 0; i < itemsRef.current.length; i++) {
        const item = itemsRef.current[i];
        item.age += dt;
        // Decelerating upward glide
        const u = Math.min(1, item.age / item.maxAge);
        const riseRate =
          (item.kind === 'crit' ? 0.72 : 0.58) * (1 - 0.55 * u);
        item.riseY += dt * riseRate;

        if (item.age < item.maxAge) {
          surviving.push(item);

          // Imperatively drive 3D height + DOM pop/fade at 60fps without React re-renders
          const grp = groupRefs.current.get(item.id);
          if (grp) {
            grp.position.set(item.x, item.y + item.riseY, item.z);
          }
          const card = cardRefs.current.get(item.id);
          if (card) {
            const scale =
              u < 0.18
                ? 0.45 + (u / 0.18) * (item.kind === 'crit' ? 0.85 : 0.65)
                : Math.max(0.68, 1.18 - (u - 0.18) * 0.42);
            const opacity =
              u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
            card.style.transform = `scale(${scale.toFixed(3)})`;
            card.style.opacity = opacity.toFixed(3);
          }
        } else {
          expired = true;
          groupRefs.current.delete(item.id);
          cardRefs.current.delete(item.id);
        }
      }

      if (expired || surviving.length !== itemsRef.current.length) {
        itemsRef.current = surviving;
        setItems(surviving);
      }
    });

    if (!visible || items.length === 0) return null;

    return (
      <group>
        {items.map((item) => {
          let badgeStyle =
            'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 border-yellow-200 shadow-amber-400/60';
          let mainTextClass = 'text-lg sm:text-xl font-black drop-shadow';
          let subTextClass =
            'text-[9px] font-black tracking-widest text-slate-950 uppercase';

          if (item.kind === 'crit') {
            badgeStyle =
              'bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-slate-950 border-amber-200 shadow-yellow-300/80 ring-2 ring-amber-300/80';
            mainTextClass = 'text-xl sm:text-2xl font-black tracking-tight';
            subTextClass =
              'text-[10px] font-black tracking-widest text-amber-950 uppercase';
          } else if (item.kind === 'riposte') {
            badgeStyle =
              'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 border-emerald-200 shadow-emerald-400/60';
            mainTextClass = 'text-base sm:text-lg font-black';
            subTextClass =
              'text-[9px] font-black tracking-widest text-emerald-950 uppercase';
          } else if (item.kind === 'parried') {
            badgeStyle =
              'bg-slate-900/90 text-amber-200 border-amber-400/60 shadow-amber-500/30';
            mainTextClass = 'text-sm sm:text-base font-extrabold';
          } else if (item.kind === 'chip') {
            badgeStyle =
              'bg-slate-800/90 text-slate-200 border-slate-600 shadow-black/40';
            mainTextClass = 'text-sm sm:text-base font-bold';
          }

          return (
            <group
              key={item.id}
              position={[item.x, item.y + item.riseY, item.z]}
              ref={(el) => {
                if (el) groupRefs.current.set(item.id, el);
                else groupRefs.current.delete(item.id);
              }}>
              <Html center zIndexRange={[10, 0]}>
                <div
                  ref={(el) => {
                    if (el) cardRefs.current.set(item.id, el);
                    else cardRefs.current.delete(item.id);
                  }}
                  className={`flex flex-col items-center px-2 py-0.5 rounded-md border shadow-lg pointer-events-none select-none ${badgeStyle}`}
                  style={{
                    transform: 'scale(0.45)',
                    opacity: 1,
                    willChange: 'transform, opacity',
                  }}>
                  <span className={mainTextClass}>{item.text}</span>
                  {item.subtext && (
                    <span className={subTextClass}>{item.subtext}</span>
                  )}
                </div>
              </Html>
            </group>
          );
        })}
      </group>
    );
  },
);
