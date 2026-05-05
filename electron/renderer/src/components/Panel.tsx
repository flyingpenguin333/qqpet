import { useState } from "react";

type TabId = "schedule" | "focus" | "chat" | "settings";

const TABS: { id: TabId; label: string }[] = [
  { id: "schedule", label: "日程" },
  { id: "focus", label: "专注" },
  { id: "chat", label: "聊天" },
  { id: "settings", label: "设置" },
];

interface PanelProps {
  children: (tab: TabId) => React.ReactNode;
  onClose: () => void;
}

export function Panel({ children, onClose }: PanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>("schedule");

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`panel-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button className="panel-close" onClick={onClose}>
          x
        </button>
      </div>
      <div className="panel-content">{children(activeTab)}</div>
    </div>
  );
}
