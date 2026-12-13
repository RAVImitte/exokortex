import { useSyncExternalStore } from "react";

export const paletteDefaults = {
  background: "#16110f",
  canvas: "#f3eee8",
  blush: "#f0e6df",
  lime: "#c6ef4d",
  ink: "#1a1513",
} as const;

export type PaletteKey = keyof typeof paletteDefaults;
export type Palette = Record<PaletteKey, string>;

const previousDefaults: Palette = {
  background: "#2f1b18",
  canvas: "#d9b4b0",
  blush: "#d9b4b0",
  lime: "#c8ff1a",
  ink: "#1a2824",
};

export const paletteFields: { key: PaletteKey; label: string; hint: string }[] = [
  { key: "background", label: "Background", hint: "Dark pages and the sidebar" },
  { key: "canvas", label: "Canvas", hint: "Light pages and the sign-in card" },
  { key: "blush", label: "Blush", hint: "Text on dark surfaces" },
  { key: "lime", label: "Lime", hint: "Buttons and highlights" },
  { key: "ink", label: "Ink", hint: "Text on light surfaces and on buttons" },
];

const storageKey = "exokortex-palette";
const variables: Record<PaletteKey, string> = {
  background: "--cherry",
  canvas: "--canvas",
  blush: "--blush",
  lime: "--lime",
  ink: "--ink",
};

const listeners = new Set<() => void>();
let current = readStored();

function readStored(): Palette {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { ...paletteDefaults };
    const parsed = JSON.parse(raw) as Partial<Palette>;
    const next: Palette = { ...paletteDefaults };
    for (const key of Object.keys(paletteDefaults) as PaletteKey[]) {
      const color = normalizeHex(parsed[key] ?? "");
      if (color) next[key] = color;
    }
    const stale = (Object.keys(previousDefaults) as PaletteKey[]).every(
      (key) => next[key] === previousDefaults[key],
    );
    if (stale) {
      localStorage.removeItem(storageKey);
      return { ...paletteDefaults };
    }
    return next;
  } catch {
    return { ...paletteDefaults };
  }
}

export function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [r, g, b] = trimmed.slice(1).split("");
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

export function applyPalette(palette: Palette): void {
  const root = document.documentElement;
  for (const key of Object.keys(variables) as PaletteKey[]) {
    if (palette[key] === paletteDefaults[key]) root.style.removeProperty(variables[key]);
    else root.style.setProperty(variables[key], palette[key]);
  }
}

function publish(next: Palette): void {
  current = next;
  applyPalette(next);
  const custom = (Object.keys(paletteDefaults) as PaletteKey[]).some(
    (key) => next[key] !== paletteDefaults[key],
  );
  if (custom) localStorage.setItem(storageKey, JSON.stringify(next));
  else localStorage.removeItem(storageKey);
  for (const listener of listeners) listener();
}

export function setPaletteColor(key: PaletteKey, value: string): void {
  const color = normalizeHex(value);
  if (!color || color === current[key]) return;
  publish({ ...current, [key]: color });
}

export function resetPalette(): void {
  publish({ ...paletteDefaults });
}

export function usePalette(): Palette {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
}

applyPalette(current);
