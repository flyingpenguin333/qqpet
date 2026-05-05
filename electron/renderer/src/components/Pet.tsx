import { useState, useEffect, useRef, useCallback } from "react";
import type { PetVisualState } from "../appearances";
import { getPetAsset } from "../assets";

interface PetProps {
  state: PetVisualState;
  onContextMenu: () => void;
  onDragStart: () => void;
  onDragStop: () => void;
}

export function Pet({ state, onContextMenu, onDragStart, onDragStop }: PetProps) {
  const [replayKey, setReplayKey] = useState(0);
  const prevRef = useRef(state);
  const draggingRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (prevRef.current !== state) {
      prevRef.current = state;
      setReplayKey((k) => k + 1);
    }
  }, [state]);

  const asset = getPetAsset(state, replayKey);

  // Auto-replay idle animation
  useEffect(() => {
    if (!asset.replayIntervalMs) return;
    const id = setInterval(() => setReplayKey((k) => k + 1), asset.replayIntervalMs);
    return () => clearInterval(id);
  }, [asset.replayIntervalMs]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button === 2) return;
      // Send drag-start once — main process handles continuous movement
      onDragStart();
      const onUp = () => {
        document.removeEventListener("pointerup", onUp);
        onDragStop();
      };
      document.addEventListener("pointerup", onUp);
    },
    [onDragStart, onDragStop]
  );

  return (
    <div
      className="pet-container"
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu();
      }}
      onPointerDown={onPointerDown}
    >
      <img
        key={asset.src + replayKey}
        src={asset.src}
        alt={state}
        className="pet-image"
        draggable={false}
      />
    </div>
  );
}
