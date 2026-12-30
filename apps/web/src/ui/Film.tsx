import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";

/** Indexes into the tones and motifs below, for frames whose picture is chosen by hand. */
export type Look = [tone: number, motif: number];

export type Mark = "circle" | "cross" | null;

interface Tone {
  tone: string;
  art: string;
  text?: string;
}

const tones: Tone[] = [
  { tone: "#2b5a4b", art: "#e9a23b" },
  { tone: "#1f4f7d", art: "#a7d3ee" },
  { tone: "#8a2f52", art: "#f1b7c9" },
  { tone: "#c98a1b", art: "#3b2503", text: "#1d1202" },
  { tone: "#374a8c", art: "#c4cef6" },
  { tone: "#526a26", art: "#dfeeb7" },
  { tone: "#1b5f66", art: "#a9e0dc" },
  { tone: "#7a3a1c", art: "#f6c39a" },
  { tone: "#474d52", art: "#c3cdd2" },
];

const motifs: ReactNode[] = [
  <g key="hill">
    <circle cx="176" cy="36" r="18" fill="currentColor" />
    <path d="M0 88Q52 34 104 78T240 50V120H0Z" fill="#000" opacity=".28" />
  </g>,
  <path
    key="waves"
    d="M-8 44q32-24 64 0t64 0 64 0 64 0M-8 68q32-24 64 0t64 0 64 0 64 0"
    fill="none"
    stroke="currentColor"
    strokeWidth="7"
  />,
  <path
    key="bars"
    d="M28 92V62M56 92V36M84 92V50M112 92V20M140 92V56M168 92V40"
    stroke="currentColor"
    strokeWidth="14"
  />,
  <g key="dials" fill="none" stroke="currentColor" strokeWidth="7">
    <circle cx="78" cy="56" r="30" />
    <circle cx="160" cy="56" r="30" />
    <path d="M78 56V38M160 56l13 13" strokeLinecap="round" />
  </g>,
  <g key="points" fill="currentColor">
    <path d="M28 76 74 46l50 20 46-40 44 18" fill="none" stroke="currentColor" strokeWidth="3.5" />
    <circle cx="28" cy="76" r="6.5" />
    <circle cx="74" cy="46" r="6.5" />
    <circle cx="124" cy="66" r="6.5" />
    <circle cx="170" cy="26" r="6.5" />
    <circle cx="214" cy="44" r="6.5" />
  </g>,
  <path
    key="lines"
    d="M22 30H160M22 52H110M22 74H190"
    stroke="currentColor"
    strokeWidth="7"
    strokeLinecap="round"
  />,
  <g key="arcs" fill="none" stroke="currentColor" strokeWidth="7">
    <path d="M52 100a68 68 0 0 1 136 0M76 100a44 44 0 0 1 88 0M100 100a20 20 0 0 1 40 0" />
  </g>,
  <g key="tiles" fill="currentColor">
    <path d="M28 20h36v32H28zM72 20h36v32H72zM160 20h36v32h-36zM72 60h36v32H72zM116 60h36v32h-36z" />
  </g>,
];

function hash(value: string): number {
  let result = 2166136261;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  result = Math.imul(result ^ (result >>> 15), 2246822507);
  return (result ^ (result >>> 13)) >>> 0;
}

export function leafName(name: string): string {
  return name.split("/").pop() || name;
}

/** The same repository always gets the same colour and motif, so it can be recognised at a glance. */
function look(name: string, chosen?: Look) {
  if (chosen) return { ...tones[chosen[0]]!, motif: motifs[chosen[1]]! };
  const seed = hash(leafName(name).toLowerCase());
  return { ...tones[seed % tones.length]!, motif: motifs[(seed >>> 5) % motifs.length]! };
}

export function MarkDrawing({ mark, draw = false }: { mark: Mark; draw?: boolean }) {
  if (!mark) return null;
  return (
    <svg
      className={`mark${draw ? " mark-draw" : ""}`}
      viewBox="0 0 252 178"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {mark === "circle" ? (
        <path
          pathLength={1}
          d="M22 26C74-4 232-10 247 40c10 40 12 112-34 126-52 14-176 14-202-6C-10 142-6 40 14 22 32 6 88-2 132 1"
        />
      ) : (
        <>
          <path pathLength={1} d="M58 14 190 92" />
          <path pathLength={1} d="M194 10 52 96" />
        </>
      )}
    </svg>
  );
}

export function Frame({
  name,
  note,
  mark = null,
  draw,
  size = "md",
  to,
  onSelect,
  selected,
  look: chosen,
}: {
  name: string;
  note?: ReactNode;
  mark?: Mark;
  draw?: boolean;
  size?: "md" | "sm";
  to?: string;
  onSelect?: () => void;
  selected?: boolean;
  look?: Look;
}) {
  const { tone, art, text, motif } = look(name, chosen);
  const style = { "--tone": tone, "--tone-art": art, "--tone-text": text } as CSSProperties;
  const className = `frame${size === "sm" ? " frame-sm" : ""}`;
  const content = (
    <>
      <svg
        className="frame-art"
        viewBox="0 0 240 108"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {motif}
      </svg>
      {size === "md" ? (
        <span className="frame-label">
          <span>{leafName(name)}</span>
          {note ? <small>{note}</small> : null}
        </span>
      ) : null}
      <MarkDrawing mark={mark} draw={draw} />
    </>
  );
  if (to) {
    return (
      <Link to={to} className={className} style={style}>
        {content}
      </Link>
    );
  }
  if (onSelect) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        aria-pressed={selected}
        onClick={onSelect}
      >
        {content}
      </button>
    );
  }
  return (
    <div className={className} style={style} aria-hidden={size === "sm" ? true : undefined}>
      {content}
    </div>
  );
}

export function BlankFrame({ children }: { children?: ReactNode }) {
  return (
    <div className="frame frame-blank" aria-hidden={children ? undefined : true}>
      {children ? <span className="frame-label">{children}</span> : null}
    </div>
  );
}

export function Strip({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`strip ${className}`} role="group" aria-label={label} tabIndex={0}>
      <div className="strip-film">{children}</div>
    </div>
  );
}
