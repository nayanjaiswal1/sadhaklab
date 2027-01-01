"use client";

import { motion, useReducedMotion } from "framer-motion";

const NODES = [
  { x: 130, y: 40, delay: 0.25 },
  { x: 510, y: 40, delay: 0.95 },
  { x: 510, y: 220, delay: 1.45 },
  { x: 130, y: 220, delay: 2.15 },
] as const;

const TRACK = { x: 40, y: 40, width: 560, height: 180, rx: 90 } as const;

export function LoopMock() {
  const reduce = useReducedMotion();

  return (
    <svg aria-hidden className="mx-auto hidden h-auto w-4/5 sm:col-span-2 sm:row-start-2 sm:my-6 sm:block" fill="none" viewBox="0 20 640 220">
      <rect {...TRACK} className="stroke-border" strokeDasharray="4 8" strokeWidth="3" />
      <motion.rect
        {...TRACK}
        className="stroke-foreground"
        initial={{ pathLength: 0 }}
        strokeWidth="3"
        transition={{ duration: reduce ? 0 : 2.4, ease: "easeInOut" }}
        viewport={{ once: true }}
        whileInView={{ pathLength: 1 }}
      />
      <text className="fill-muted-foreground text-base" textAnchor="middle" x="320" y="135">
        One account
      </text>
      {NODES.map(({ x, y, delay }) => (
        <g key={delay}>
          <circle className="fill-card stroke-foreground" cx={x} cy={y} r="14" strokeWidth="3" />
          <circle className="fill-border" cx={x} cy={y} r="6" />
          <motion.circle
            className="fill-fanout-sun"
            cx={x}
            cy={y}
            initial={{ opacity: 0 }}
            r="6"
            transition={{ delay: reduce ? 0 : delay, duration: reduce ? 0 : 0.3 }}
            viewport={{ once: true }}
            whileInView={{ opacity: 1 }}
          />
        </g>
      ))}
    </svg>
  );
}
