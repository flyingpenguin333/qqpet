export type PetStage = "egg" | "larva" | "teen" | "adult";

export interface PetState {
  userId: string;
  mood: number;       // 0-100
  exp: number;        // 0+
  stage: PetStage;
  currentAction: string;
  lastActiveAt: number; // Unix timestamp ms
  createdAt: number;
  updatedAt: number;
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description?: string;
  deadline?: number;   // Unix timestamp ms
  completedAt?: number;
  source: "qq" | "simulation" | "manual";
  createdAt: number;
}

export interface FocusSession {
  id: string;
  userId: string;
  durationMin: number;
  startedAt: number;
  endedAt?: number;
  status: "active" | "completed" | "stopped";
  completedMin?: number;
}

export interface Simulation {
  id: string;
  userId: string;
  taskTitle: string;
  deadline?: number;
  freeText?: string;
  steps: SimStep[];
  currentStep: number;
  status: "generating" | "active" | "success" | "failed";
  createdAt: number;
}

export interface SimStep {
  index: number;
  checkpointName: string;
  doScenario: string;
  giveupScenario: string;
  userChoice?: "continue" | "giveup";
}

export interface Reward {
  mood: number;
  exp: number;
}

export type WsMessageType =
  | "pet.state_update"
  | "pet.action"
  | "pet.stage_up"
  | "focus.progress"
  | "focus.completed"
  | "sim.started"
  | "sim.step"
  | "sim.success"
  | "sim.failed"
  | "task.update";

export interface WsMessage<T = unknown> {
  type: WsMessageType;
  data: T;
  timestamp: number;
}
