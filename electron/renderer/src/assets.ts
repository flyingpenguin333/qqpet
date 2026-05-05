import type { PetVisualState } from "./appearances";
import { CRAYFISH_APPEARANCE, resolveAsset } from "./appearances";

const warned = new Set<string>();

export interface PetAsset {
  src: string;
  isPlaceholder: boolean;
  replayIntervalMs?: number;
}

export function getPetAsset(
  state: PetVisualState,
  replayKey = 0
): PetAsset {
  const resolved = resolveAsset(state);
  const entry = CRAYFISH_APPEARANCE[state];

  if (entry.isPlaceholder && !warned.has(state)) {
    warned.add(state);
    console.warn(`Using placeholder asset for state: ${state}`);
  }

  const src = new URL(window.qqpet.assetUrl(resolved.src));
  if (replayKey > 0) {
    src.searchParams.set("replay", String(replayKey));
  }

  return {
    src: src.href,
    isPlaceholder: Boolean(entry.isPlaceholder),
    replayIntervalMs: entry.replayIntervalMs,
  };
}
