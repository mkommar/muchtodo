/**
 * Core types for the scheduling optimizer
 */

export interface ScheduleTask {
  id: string;
  title: string;
  durationMins: number;
  deadline?: Date;
  earliestStart?: Date;
  energy: 'low' | 'med' | 'high';
  priority: number; // 1-5
  category: string;
  aversion: number; // 1-5
  canSplit: boolean;
  minChunkMins: number;
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface ScheduleBlock {
  id: string;
  taskId: string | null;
  task?: ScheduleTask;
  startTime: Date;
  endTime: Date;
  durationMins: number;
  blockType: 'task' | 'break' | 'buffer';
  isLocked: boolean;
  isSplit: boolean;
  splitIndex?: number;
  status: 'scheduled' | 'in_progress' | 'completed' | 'skipped';
}

export interface ScheduleState {
  blocks: ScheduleBlock[];
  unscheduledTasks: ScheduleTask[];
}

export interface SchedulerConfig {
  date: Date;
  availabilityWindows: TimeWindow[];
  mode: 'gentle' | 'sprint';
  peakEnergyTime: 'morning' | 'afternoon' | 'evening';
  shortBreakMins: number;
  longBreakMins: number;
  workBlockMaxMins: number;
  bufferMins: number;
  contextSwitchPenalty: number;
}

export interface ScoreBreakdown {
  totalScore: number;
  deadlineViolations: number;
  contextSwitches: number;
  fragmentationPenalty: number;
  energyMismatch: number;
  aversionBonus: number;
  disruptionCost: number;
  bufferPenalty: number;
  lateness: number;
}

export interface PlacementReason {
  type: 'deadline' | 'energy' | 'aversion' | 'priority' | 'context' | 'availability';
  description: string;
  score: number;
}

export interface ScheduleResult {
  schedule: ScheduleState;
  score: ScoreBreakdown;
  explanations: Map<string, PlacementReason[]>;
  iterations: number;
  timeMs: number;
}

// Neighbor move types for SA
export type NeighborMove =
  | { type: 'swap'; index1: number; index2: number }
  | { type: 'move'; fromIndex: number; toIndex: number }
  | { type: 'toggleSplit'; taskId: string }
  | { type: 'shiftBlock'; blockIndex: number; shiftMins: number }
  | { type: 'insertBreak'; afterIndex: number };
