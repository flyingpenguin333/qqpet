import { useState } from "react";
import { Pet } from "./components/Pet";
import { SpeechBubble } from "./components/SpeechBubble";
import { Panel } from "./components/Panel";
import { Schedule } from "./components/Schedule";
import { FocusTimer } from "./components/FocusTimer";
import { Chat } from "./components/Chat";
import { Settings } from "./components/Settings";
import { usePetState } from "./hooks/usePetState";

export function App() {
  const [panelOpen, setPanelOpen] = useState(false);

  // Listen for panel toggle from main process
  useState(() => {
    window.qqpet.onPanelToggle((open: boolean) => setPanelOpen(open));
  });

  const {
    petState,
    visualState,
    tasks,
    focusSession,
    bubbleText,
    wsConnected,
    wsSend,
  } = usePetState();

  const handleClosePanel = () => {
    setPanelOpen(false);
    window.qqpet.panelClose();
  };

  const handleCompleteTask = (taskId: string) => {
    wsSend({ type: "task.complete", taskId });
  };

  const handleChatSend = (message: string) => {
    wsSend({ type: "chat.message", text: message });
  };

  return (
    <div className="app">
      <div className="pet-area">
        <SpeechBubble text={bubbleText} />
        <Pet
          state={visualState}
          onContextMenu={() => {
            setPanelOpen(true);
            window.qqpet.petContextMenu();
          }}
          onDragStart={() => window.qqpet.petDragStart()}
          onDragStop={() => window.qqpet.petDragStop()}
        />
        {!wsConnected && <div className="disconnected-badge">未连接</div>}
      </div>
      {panelOpen && (
        <Panel onClose={handleClosePanel}>
          {(tab) => {
            switch (tab) {
              case "schedule":
                return (
                  <Schedule tasks={tasks} onCompleteTask={handleCompleteTask} />
                );
              case "focus":
                return (
                  <FocusTimer
                    elapsed={
                      focusSession
                        ? Date.now() - focusSession.startedAt
                        : undefined
                    }
                    duration={focusSession?.durationMin}
                  />
                );
              case "chat":
                return (
                  <Chat onSend={handleChatSend} connected={wsConnected} />
                );
              case "settings":
                return <Settings petState={petState} />;
            }
          }}
        </Panel>
      )}
    </div>
  );
}
