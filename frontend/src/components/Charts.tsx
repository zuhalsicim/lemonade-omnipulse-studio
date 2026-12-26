import React from "react";
import type { BenchmarkLevel } from "../lib/api";

export const ScalingChart: React.FC<{ levels: BenchmarkLevel[] }> = ({ levels }) => {
  if (!levels.length) return null;
  const maxTok = Math.max(...levels.map((l) => l.aggregate_tok_s), 1);
  const w = 620;
  const h = 210;
  const padL = 56;
  const padB = 34;
  const plotW = w - padL - 20;
  const plotH = h - padB - 20;
  const barW = Math.min(68, plotW / levels.length - 18);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "220px", background: "#07090e", borderRadius: 10, border: "1px solid #1e2638" }}>
      {[0.25, 0.5, 0.75, 1].map((frac) => {
        const y = 20 + plotH * (1 - frac);
        return (
          <g key={frac}>
            <line x1={padL} y1={y} x2={w - 16} y2={y} stroke="#1d2638" strokeDasharray="3 3" />
            <text x={padL - 8} y={y + 4} textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
              {Math.round(maxTok * frac)}
            </text>
          </g>
        );
      })}
      {levels.map((lv, idx) => {
        const cx = padL + ((idx + 0.5) * plotW) / levels.length;
        const bh = (lv.aggregate_tok_s / maxTok) * plotH;
        const y = 20 + plotH - bh;
        return (
          <g key={lv.concurrency}>
            <defs>
              <linearGradient id={`g-${idx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff4750" />
                <stop offset="100%" stopColor="#881118" />
              </linearGradient>
            </defs>
            <rect x={cx - barW / 2} y={y} width={barW} height={bh} rx="6" fill={`url(#g-${idx})`} />
            <text x={cx} y={y - 6} textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="700" fontFamily="monospace">
              {lv.aggregate_tok_s.toFixed(0)} t/s
            </text>
            <text x={cx} y={h - 14} textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">
              {lv.concurrency} slot{lv.concurrency > 1 ? "s" : ""} ({lv.speedup_vs_1}x)
            </text>
          </g>
        );
      })}
    </svg>
  );
};
