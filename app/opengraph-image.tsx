import { ImageResponse } from "next/og";

// Хуваалцах зураг — өнгө нь брэндийн токены hex хувилбар (ImageResponse CSS хувьсагч уншихгүй).
export const alt = "Entry Store";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PAPER = "#f7f9fc";
const INK = "#121922";
const MUTED = "#515963";
const ACCENT = "#083c75";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: PAPER, color: INK }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40, fontWeight: 600 }}>
          <svg width="56" height="56" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="15" fill={ACCENT} />
            <rect x="17" y="19" width="30" height="5" rx="2.5" fill={PAPER} />
            <rect x="17" y="30" width="21" height="5" rx="2.5" fill={PAPER} />
            <rect x="17" y="41" width="30" height="5" rx="2.5" fill={PAPER} />
          </svg>
          Entry Store
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 600, letterSpacing: -3, lineHeight: 1.05 }}>AI skills and extensions for accounting.</div>
          <div style={{ fontSize: 32, color: MUTED }}>store.entry.mn</div>
        </div>
      </div>
    ),
    size
  );
}
