"use client";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

/** Leans a card towards the pointer in 3D, with a moving highlight. Mouse only: touch keeps its own gestures. */
export function Tilt({ children, className = "", max = 9 }: { children: React.ReactNode; className?: string; max?: number }) {
  const still = useReducedMotion(), x = useMotionValue(0.5), y = useMotionValue(0.5), o = useMotionValue(0);
  const s = { stiffness: 220, damping: 22 };
  const rotateY = useSpring(useTransform(x, [0, 1], [-max, max]), s), rotateX = useSpring(useTransform(y, [0, 1], [max, -max]), s), shine = useSpring(o, s);
  const gx = useTransform(x, (v) => v * 100), gy = useTransform(y, (v) => v * 100);
  const background = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgb(255 255 255 / .35), transparent 45%)`;
  return (
    <div className={`[perspective:1100px] ${className}`} onPointerMove={(e) => { if (still || e.pointerType !== "mouse" || e.buttons) return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width); y.set((e.clientY - r.top) / r.height); o.set(1); }} onPointerLeave={() => { x.set(0.5); y.set(0.5); o.set(0); }}>
      <motion.div style={{ rotateX, rotateY }} className="relative size-full [transform-style:preserve-3d]">{children}<motion.div aria-hidden style={{ background, opacity: shine }} className="pointer-events-none absolute inset-0 z-[4] rounded-[30px]" /></motion.div>
    </div>
  );
}
