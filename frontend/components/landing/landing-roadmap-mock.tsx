"use client";

import { motion, useReducedMotion } from "framer-motion";

const NODES = [
  { x: 80, y: 130, label: "Basics" },
  { x: 240, y: 50, label: "Build" },
  { x: 400, y: 120, label: "Ship" },
  { x: 560, y: 40, label: "Interview" },
] as const;

const PATH = "M80 130 C160 130 160 50 240 50 S320 120 400 120 S480 40 560 40";
const MODULES = ["Course · Databases", "Lab · Fix the checkout bug", "Practice · Rate limiter"] as const;

export function RoadmapMock() {
  const reduce = useReducedMotion();
  return (
    <div aria-hidden className="mx-auto w-full max-w-3xl rounded-xl border border-border bg-card p-5 text-start shadow-lg sm:p-6">
      <p className="text-xs text-muted-foreground">Roadmap · job-ready backend engineer · 12 weeks</p>
      <svg className="mt-4 h-auto w-full" fill="none" viewBox="0 20 640 130">
        <path className="stroke-border" d={PATH} strokeDasharray="4 8" strokeLinecap="round" strokeWidth="3" />
        <motion.path
          className="stroke-foreground"
          d={PATH}
          initial={{ pathLength: 0 }}
          strokeLinecap="round"
          strokeWidth="3"
          transition={{ duration: reduce ? 0 : 1.8, ease: "easeInOut" }}
          viewport={{ once: true }}
          whileInView={{ pathLength: 1 }}
        />
        {NODES.map(({ x, y, label }, index) => (
          <motion.g
            initial={{ opacity: 0 }}
            key={label}
            transition={{ delay: reduce ? 0 : 0.3 + index * 0.45, duration: reduce ? 0 : 0.4 }}
            viewport={{ once: true }}
            whileInView={{ opacity: 1 }}
          >
            <circle className="fill-card stroke-foreground" cx={x} cy={y} r="11" strokeWidth="3" />
            <circle className="fill-fanout-sun" cx={x} cy={y} r="5" />
          </motion.g>
        ))}
      </svg>
      <ol className="grid grid-cols-4 text-center text-xs font-medium sm:text-sm">
        {NODES.map(({ label }) => (
          <li key={label}>{label}</li>
        ))}
      </ol>
      <ul className="mt-5 grid gap-2 sm:grid-cols-3">
        {MODULES.map((item) => (
          <li className="rounded-md bg-muted px-3 py-2.5 text-sm font-medium" key={item}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
