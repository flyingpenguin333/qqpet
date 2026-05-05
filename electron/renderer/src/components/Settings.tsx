import type { PetState } from "../../../shared/types";

const STAGE_LABELS: Record<string, string> = {
  egg: "蛋",
  larva: "幼体",
  teen: "少年",
  adult: "成体",
};

interface SettingsProps {
  petState: PetState;
}

export function Settings({ petState }: SettingsProps) {
  return (
    <div className="settings">
      <h3>宠物状态</h3>
      <div className="setting-item">
        <span>阶段</span>
        <span className="setting-value">{STAGE_LABELS[petState.stage] ?? petState.stage}</span>
      </div>
      <div className="setting-item">
        <span>心情</span>
        <div className="setting-bar">
          <div className="setting-bar-fill mood" style={{ width: `${petState.mood}%` }} />
          <span className="setting-bar-text">{petState.mood}/100</span>
        </div>
      </div>
      <div className="setting-item">
        <span>经验</span>
        <div className="setting-bar">
          <div className="setting-bar-fill exp" style={{ width: `${Math.min((petState.exp / 600) * 100, 100)}%` }} />
          <span className="setting-bar-text">{petState.exp}</span>
        </div>
      </div>

      <h3 style={{ marginTop: 16 }}>连接</h3>
      <div className="setting-item">
        <span>服务器</span>
        <span className="setting-value">ws://localhost:3001</span>
      </div>
      <div className="setting-item">
        <span>外观</span>
        <span className="setting-value">QQ 企鹅</span>
      </div>
    </div>
  );
}
