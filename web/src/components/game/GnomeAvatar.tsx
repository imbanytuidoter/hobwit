import { useId } from "react"
import { PALETTE, TONES } from "@/game/look"
import { D, eyes as eyeShapes } from "@/game/glossyParts"

const COATS = ["#3f6fd8", "#2f9e6a", "#d4473f", "#7a52cc", "#e08a2e", "#2a8fa3", "#c2477f", "#556070", "#8a6a3a", "#3b3f8f", "#e3b23c"]

type Props = { tone: number; eyes: number; hat: number; outfit: number; mood: "happy" | "flat" | "sad" | "asleep" | "ghost" }

export default function GnomeAvatar({ tone, eyes, hat, outfit, mood }: Props) {
  const id = "g" + useId().replace(/[^a-zA-Z0-9]/g, "")
  const ghost = mood === "ghost"
  const pal = ghost ? PALETTE.ghost : PALETTE[TONES[tone] ?? "pink"]
  const coat = ghost ? "#e6def2" : COATS[outfit % COATS.length]
  const skin = ghost ? "#efe8f7" : "#ffc9a3"
  const awake = mood === "happy" || mood === "flat" || mood === "sad"
  const mushroom = hat === 9
  const droop = mood === "sad" || mood === "asleep" ? 26 : 12
  return (
    <svg viewBox="0 0 200 220" style={{ width: "100%", height: "100%", display: "block", overflow: "visible", opacity: ghost ? 0.7 : 1 }} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}h`} x1="0" x2="1">
          <stop offset="0" stopColor={pal[0]} />
          <stop offset="0.55" stopColor={pal[1]} />
          <stop offset="1" stopColor={pal[2]} />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="212" rx="58" ry="7" fill="rgba(0,0,0,0.18)" />
      <ellipse cx="74" cy="204" rx="20" ry="11" fill="#5a3a2e" />
      <ellipse cx="126" cy="204" rx="20" ry="11" fill="#5a3a2e" />
      <path d="M44 200 C 38 160, 52 130, 100 126 C 148 130, 162 160, 156 200 Z" fill={coat} />
      <rect x="44" y="172" width="112" height="10" rx="4" fill="#3b2a24" />
      <rect x="90" y="170" width="20" height="14" rx="3" fill="#f2c14e" />
      <circle cx="100" cy="104" r="44" fill={skin} />
      {awake &&
        (eyes > 0 ? (
          <g transform="translate(100 96) scale(0.62) translate(-100 -112)">
            {eyeShapes(eyes).map((z, i) => (
              <path key={i} d={z.d} fill={z.f} stroke={z.s} strokeWidth={z.w} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </g>
        ) : (
          <g>
            <ellipse cx="85" cy="96" rx="6" ry="7" fill={D} />
            <ellipse cx="115" cy="96" rx="6" ry="7" fill={D} />
            <circle cx="87" cy="93" r="2" fill="#fff" />
            <circle cx="117" cy="93" r="2" fill="#fff" />
          </g>
        ))}
      {!awake && !ghost && (
        <g fill="none" stroke={D} strokeWidth="3" strokeLinecap="round">
          <path d="M78 96 Q 85 101 92 96" />
          <path d="M108 96 Q 115 101 122 96" />
        </g>
      )}
      {ghost && (
        <g fill="none" stroke="#8E7FA8" strokeWidth="2.5" strokeDasharray="3 3">
          <circle cx="85" cy="96" r="6" />
          <circle cx="115" cy="96" r="6" />
        </g>
      )}
      <path d="M58 112 C 56 150, 78 176, 100 182 C 122 176, 144 150, 142 112 C 128 124, 72 124, 58 112 Z" fill="#fbf6ee" />
      <circle cx="60" cy="118" r="11" fill="#fbf6ee" />
      <circle cx="140" cy="118" r="11" fill="#fbf6ee" />
      <path d="M78 120 Q 90 112 100 118 Q 110 112 122 120 Q 110 128 100 122 Q 90 128 78 120 Z" fill="#f1e9dd" />
      <circle cx="100" cy="112" r="12" fill="#ff9f8a" />
      {mood === "happy" && (
        <g fill="rgba(255,92,120,0.35)">
          <ellipse cx="74" cy="110" rx="7" ry="4" />
          <ellipse cx="126" cy="110" rx="7" ry="4" />
        </g>
      )}
      {mushroom ? (
        <g>
          <path d="M40 86 C 40 34, 160 34, 160 86 Z" fill="#e2483f" />
          <circle cx="76" cy="62" r="7" fill="#fff" />
          <circle cx="112" cy="52" r="6" fill="#fff" />
          <circle cx="136" cy="72" r="6" fill="#fff" />
          <rect x="44" y="80" width="112" height="9" rx="4.5" fill="#fff4e6" />
        </g>
      ) : (
        <g>
          <path d={`M54 84 C 64 56, 84 22, ${118 + droop} ${12 + droop * 0.3} C 132 40, 148 62, 146 84 Z`} fill={`url(#${id}h)`} />
          <rect x="50" y="78" width="100" height="12" rx="6" fill={pal[2]} />
          {hat === 2 && <circle cx={118 + droop} cy={12 + droop * 0.3} r="10" fill="#fff" />}
          {hat === 4 && <path d={`M${118 + droop} ${0 + droop * 0.3} l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1 z`} fill="#f2c14e" />}
          {hat === 3 && <path d="M54 80 l8 -14 8 14 8 -14 8 14 8 -14 8 14 8 -14 8 14 8 -14 8 14 8 -14 6 14 Z" fill="#f2c14e" />}
          {hat === 5 && [62, 82, 100, 118, 138].map((x, i) => <circle key={x} cx={x} cy="80" r="6" fill={["#ff85b5", "#ffd84d", "#7fe0ae", "#7fb8ff", "#fff"][i]} />)}
          {hat === 7 && <circle cx={118 + droop} cy={16 + droop * 0.3} r="7" fill="#f2c14e" />}
          {hat === 10 && <ellipse cx="100" cy="6" rx="26" ry="6" fill="none" stroke="#f2c14e" strokeWidth="4" />}
        </g>
      )}
    </svg>
  )
}
