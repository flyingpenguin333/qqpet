import { useState, useCallback } from "react";
import type { PetState, FocusSession, Task } from "../../../shared/types";
import type { PetVisualState } from "../appearances";
import { useWebSocket } from "./useWebSocket";

const INITIAL_PET_STATE: PetState = {
  userId: "",
  mood: 50,
  exp: 0,
  stage: "egg",
  currentAction: "idle",
  lastActiveAt: 0,
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

function actionToVisualState(action: string): PetVisualState {
  if (action.includes("focus") || action.includes("focusing")) return "focusing";
  if (action.includes("celebrat") || action.includes("happy")) return "celebrating";
  if (action.includes("sad") || action.includes("depress")) return "sad";
  if (action.includes("reward") || action.includes("complete")) return "happy";
  return "idle";
}

export function usePetState() {
  const [petState, setPetState] = useState<PetState>(INITIAL_PET_STATE);
  const [visualState, setVisualState] = useState<PetVisualState>("idle");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [focusSession, setFocusSession] = useState<FocusSession | null>(null);
  const [bubbleText, setBubbleText] = useState<string | null>(null);

  const handleMessage = useCallback(
    (type: string, data: unknown) => {
      switch (type) {
        case "pet.state_update":
          setPetState(data as PetState);
          setVisualState(actionToVisualState((data as PetState).currentAction));
          break;
        case "pet.action":
          setVisualState(actionToVisualState(data as string));
          break;
        case "pet.stage_up":
          setBubbleText("升级啦！");
          setTimeout(() => setBubbleText(null), 3000);
          break;
        case "focus.progress":
          setFocusSession(data as FocusSession);
          break;
        case "focus.completed":
          setFocusSession(null);
          setBubbleText("专注完成！");
          setTimeout(() => setBubbleText(null), 3000);
          break;
        case "task.update":
          setTasks(data as Task[]);
          break;
      }
    },
    []
  );

  const ws = useWebSocket("ws://localhost:3001");

  // subscribe to all message types
  useState(() => {
    const types = [
      "pet.state_update",
      "pet.action",
      "pet.stage_up",
      "focus.progress",
      "focus.completed",
      "task.update",
    ];
    for (const type of types) {
      ws.on(type, (data) => handleMessage(type, data));
    }
  });

  return {
    petState,
    visualState,
    tasks,
    focusSession,
    bubbleText,
    setBubbleText,
    wsConnected: ws.connected,
    wsSend: ws.send,
  };
}
