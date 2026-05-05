import type { PetState } from "../../../shared/types";

interface StatusBarProps {
  petState: PetState;
}

const STAGE_LABELS: Record<string, string> = {
  egg: "蛋",
  larva: "幼体",
  teen: "少年",
  adult: "成体",
};

export function StatusBar({ petState }: StatusBarProps) {
  return (
    <div className="status-bar">
      <div className="bar-group">
        <span className="bar-label">心情</span>
        <div className="bar-track">
          <div
            className="bar-fill mood-fill"
            style={{ width: `${petState.mood}%` }}
          />
        </div>
        <span className="bar-value">{petState.mood}</span>
      </div>
      <div className="bar-group">
        <span className="bar-label">经验</span>
        <div className="bar-track">
          <div
            className="bar-fill exp-fill"
            style={{ width: `${Math.min((petState.exp / 600) * 100, 100)}%` }}
          />
        </div>
        <span className="bar-value">{petState.exp}</span>
      </div>
      <div className="stage-label">{STAGE_LABELS[petState.stage] ?? petState.stage}</div>
    </div>
  );
}
