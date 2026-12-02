import { ImageResponse } from "next/og";

export const alt = "Hyetra: rain hedges for outdoor events, priced by the forecast";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse cannot read CSS variables, so the IDENTITY.md hexes appear here directly.
const INK = "#17161a";
const GROUND = "#ffffff";
const ACCENT = "#a3c918";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: GROUND, position: "relative" }}>
        <div
          style={{
            position: "absolute",
            top: 0,
            right: -160,
            width: 660,
            height: 630,
            background: ACCENT,
            transform: "skewX(-14deg)",
          }}
        />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, width: 760, color: INK }}>
          <div style={{ fontSize: 40, fontWeight: 800 }}>Hyetra</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.02, letterSpacing: -2 }}>Rain on your date? Get paid for it.</div>
            <div style={{ fontSize: 28, marginTop: 28, lineHeight: 1.35 }}>
              A rain hedge for one venue on one day. Priced by 51 forecast runs, settled by the rain that fell, on Solana.
            </div>
          </div>
        </div>
        <div style={{ position: "absolute", right: 150, top: 150, width: 120, height: 340, border: `10px solid ${INK}`, background: GROUND, display: "flex", alignItems: "flex-end" }}>
          <div style={{ width: "100%", height: 126, background: INK }} />
        </div>
      </div>
    ),
    size
  );
}
