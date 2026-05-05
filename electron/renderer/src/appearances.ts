export type PetVisualState =
  | "idle"
  | "happy"
  | "sad"
  | "focusing"
  | "celebrating";

export interface PetAssetEntry {
  path: string | string[];
  isPlaceholder?: boolean;
  replayIntervalMs?: number;
}

const mm = (subpath: string) => `MM/Adult/${subpath}.gif`;

export const CRAYFISH_APPEARANCE: Record<PetVisualState, PetAssetEntry> = {
  idle: {
    path: mm("prostrate/Stand"),
    replayIntervalMs: 8000,
  },
  happy: {
    path: [mm("happy/Appear"), mm("happy/Stand")],
  },
  sad: {
    path: mm("sad/Stand"),
  },
  focusing: {
    path: mm("peaceful/Speak"),
  },
  celebrating: {
    path: [mm("LevUp"), mm("happy/play/P1")],
  },
};

const STATE_FALLBACK: Partial<Record<PetVisualState, PetVisualState>> = {
  sad: "idle",
  celebrating: "happy",
  focusing: "idle",
};

export function resolveAsset(
  state: PetVisualState
): { src: string; fallback: PetVisualState | null } {
  const entry = CRAYFISH_APPEARANCE[state];
  const paths = Array.isArray(entry.path) ? entry.path : [entry.path];
  const selected = paths[Math.floor(Math.random() * paths.length)];
  return { src: selected, fallback: STATE_FALLBACK[state] ?? null };
}
