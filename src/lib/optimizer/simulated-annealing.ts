/**
 * Simulated Annealing Optimizer for Task Scheduling
 * 
 * This module implements a metaheuristics-based scheduler that finds
 * near-optimal task orderings and time slot assignments.
 * 
 * State Representation:
 * - An ordering of tasks (array of task indices)
 * - Split decisions per task (boolean + chunk count)
 * - Assignment to time slots (computed from ordering)
 * 
 * Neighbor Operators:
 * - swap: Exchange positions of two tasks
 * - move: Move a task to a different position
 * - toggleSplit: Enable/disable splitting for a task
 * - shiftBlock: Adjust start time of a block
 * - insertBreak: Add a break after a task
 */

import { v4 as uuidv4 } from 'uuid';
import {
  ScheduleTask,
  ScheduleBlock,
  ScheduleState,
  SchedulerConfig,
  ScheduleResult,
  NeighborMove,
  PlacementReason,
} from './types';
import { calculateScore, getPlacementReasons, WEIGHTS } from './scoring';

// SA Parameters
const INITIAL_TEMPERATURE = 1000;
const COOLING_RATE = 0.995;
const MIN_TEMPERATURE = 0.1;
const MAX_ITERATIONS = 5000;
const MAX_TIME_MS = 3000; // 3 seconds max

interface InternalState {
  taskOrder: number[];
  splitDecisions: Map<string, { split: boolean; chunks: number }>;
}

/**
 * Generate initial state from tasks
 */
function generateInitialState(tasks: ScheduleTask[]): InternalState {
  // Sort by priority (desc) and deadline (asc)
  const indices = tasks.map((_, i) => i);
  indices.sort((a, b) => {
    const taskA = tasks[a];
    const taskB = tasks[b];
    
    // High aversion tasks first (eat the frog)
    if (taskA.aversion !== taskB.aversion) {
      return taskB.aversion - taskA.aversion;
    }
    
    // Then by priority
    if (taskA.priority !== taskB.priority) {
      return taskB.priority - taskA.priority;
    }
    
    // Then by deadline
    if (taskA.deadline && taskB.deadline) {
      return taskA.deadline.getTime() - taskB.deadline.getTime();
    }
    if (taskA.deadline) return -1;
    if (taskB.deadline) return 1;
    
    return 0;
  });
  
  // Initialize split decisions
  const splitDecisions = new Map<string, { split: boolean; chunks: number }>();
  for (const task of tasks) {
    if (task.canSplit && task.durationMins > 60) {
      const chunks = Math.ceil(task.durationMins / task.minChunkMins);
      splitDecisions.set(task.id, { split: true, chunks: Math.min(chunks, 4) });
    } else {
      splitDecisions.set(task.id, { split: false, chunks: 1 });
    }
  }
  
  return { taskOrder: indices, splitDecisions };
}

/**
 * Convert internal state to schedule blocks
 */
function stateToSchedule(
  internalState: InternalState,
  tasks: ScheduleTask[],
  config: SchedulerConfig,
  lockedBlocks: ScheduleBlock[]
): ScheduleState {
  const blocks: ScheduleBlock[] = [...lockedBlocks];
  const unscheduledTasks: ScheduleTask[] = [];
  
  // Get available time slots (excluding locked blocks)
  const slots = getAvailableSlots(config.availabilityWindows, lockedBlocks, config);
  
  let slotIndex = 0;
  let slotOffset = 0;
  let workSinceBreak = 0;
  
  for (const taskIndex of internalState.taskOrder) {
    const task = tasks[taskIndex];
    const splitInfo = internalState.splitDecisions.get(task.id);
    const numChunks = splitInfo?.split ? splitInfo.chunks : 1;
    const chunkDuration = Math.ceil(task.durationMins / numChunks);
    
    for (let chunkIdx = 0; chunkIdx < numChunks; chunkIdx++) {
      // Check if we need a break
      if (workSinceBreak >= config.workBlockMaxMins) {
        // Insert break
        const breakBlock = createBreakBlock(slots, slotIndex, slotOffset, config.shortBreakMins);
        if (breakBlock) {
          blocks.push(breakBlock);
          slotOffset += config.shortBreakMins;
          workSinceBreak = 0;
        }
      }
      
      // Find slot for this chunk
      const placement = findSlotForTask(
        slots,
        slotIndex,
        slotOffset,
        chunkDuration,
        task.earliestStart
      );
      
      if (placement) {
        const block: ScheduleBlock = {
          id: uuidv4(),
          taskId: task.id,
          task: task,
          startTime: placement.start,
          endTime: new Date(placement.start.getTime() + chunkDuration * 60000),
          durationMins: chunkDuration,
          blockType: 'task',
          isLocked: false,
          isSplit: numChunks > 1,
          splitIndex: numChunks > 1 ? chunkIdx : undefined,
          status: 'scheduled',
        };
        blocks.push(block);
        
        slotIndex = placement.slotIndex;
        slotOffset = placement.offset + chunkDuration;
        workSinceBreak += chunkDuration;
        
        // Add buffer in gentle mode
        if (config.mode === 'gentle' && config.bufferMins > 0) {
          slotOffset += config.bufferMins;
        }
      } else {
        // Couldn't schedule this chunk
        if (chunkIdx === 0) {
          unscheduledTasks.push(task);
        }
        break;
      }
    }
  }
  
  // Sort blocks by start time
  blocks.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  
  return { blocks, unscheduledTasks };
}

interface TimeSlot {
  start: Date;
  end: Date;
  availableMins: number;
}

function getAvailableSlots(
  windows: { start: Date; end: Date }[],
  lockedBlocks: ScheduleBlock[],
  config: SchedulerConfig
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  
  for (const window of windows) {
    let currentStart = window.start;
    
    // Find locked blocks in this window
    const blocksInWindow = lockedBlocks
      .filter((b) => b.startTime >= window.start && b.endTime <= window.end)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
    
    for (const block of blocksInWindow) {
      if (currentStart < block.startTime) {
        const availableMins = (block.startTime.getTime() - currentStart.getTime()) / 60000;
        if (availableMins >= 5) {
          slots.push({ start: currentStart, end: block.startTime, availableMins });
        }
      }
      currentStart = block.endTime;
    }
    
    // Remaining time after last locked block
    if (currentStart < window.end) {
      const availableMins = (window.end.getTime() - currentStart.getTime()) / 60000;
      if (availableMins >= 5) {
        slots.push({ start: currentStart, end: window.end, availableMins });
      }
    }
  }
  
  return slots;
}

function findSlotForTask(
  slots: TimeSlot[],
  startSlotIndex: number,
  startOffset: number,
  durationMins: number,
  earliestStart?: Date
): { slotIndex: number; offset: number; start: Date } | null {
  for (let i = startSlotIndex; i < slots.length; i++) {
    const slot = slots[i];
    const offset = i === startSlotIndex ? startOffset : 0;
    const availableStart = new Date(slot.start.getTime() + offset * 60000);
    
    // Check earliest start constraint
    let actualStart = availableStart;
    if (earliestStart && earliestStart > availableStart) {
      actualStart = earliestStart;
      if (actualStart >= slot.end) continue; // This slot is before earliest start
    }
    
    const actualOffset = (actualStart.getTime() - slot.start.getTime()) / 60000;
    const remainingMins = slot.availableMins - actualOffset;
    
    if (remainingMins >= durationMins) {
      return { slotIndex: i, offset: actualOffset, start: actualStart };
    }
  }
  
  return null;
}

function createBreakBlock(
  slots: TimeSlot[],
  slotIndex: number,
  offset: number,
  breakMins: number
): ScheduleBlock | null {
  const slot = slots[slotIndex];
  if (!slot) return null;
  
  const start = new Date(slot.start.getTime() + offset * 60000);
  const end = new Date(start.getTime() + breakMins * 60000);
  
  if (end > slot.end) return null;
  
  return {
    id: uuidv4(),
    taskId: null,
    startTime: start,
    endTime: end,
    durationMins: breakMins,
    blockType: 'break',
    isLocked: false,
    isSplit: false,
    status: 'scheduled',
  };
}

/**
 * Generate a random neighbor state
 */
function generateNeighbor(
  state: InternalState,
  tasks: ScheduleTask[]
): { state: InternalState; move: NeighborMove } {
  const newState: InternalState = {
    taskOrder: [...state.taskOrder],
    splitDecisions: new Map(state.splitDecisions),
  };
  
  const moveType = Math.random();
  let move: NeighborMove;
  
  if (moveType < 0.4 && newState.taskOrder.length >= 2) {
    // Swap two tasks
    const i = Math.floor(Math.random() * newState.taskOrder.length);
    let j = Math.floor(Math.random() * newState.taskOrder.length);
    while (j === i) j = Math.floor(Math.random() * newState.taskOrder.length);
    
    [newState.taskOrder[i], newState.taskOrder[j]] = [newState.taskOrder[j], newState.taskOrder[i]];
    move = { type: 'swap', index1: i, index2: j };
  } else if (moveType < 0.7 && newState.taskOrder.length >= 2) {
    // Move a task to a different position
    const from = Math.floor(Math.random() * newState.taskOrder.length);
    let to = Math.floor(Math.random() * newState.taskOrder.length);
    while (to === from) to = Math.floor(Math.random() * newState.taskOrder.length);
    
    const [task] = newState.taskOrder.splice(from, 1);
    newState.taskOrder.splice(to, 0, task);
    move = { type: 'move', fromIndex: from, toIndex: to };
  } else {
    // Toggle split for a splittable task
    const splittableTasks = tasks.filter((t) => t.canSplit && t.durationMins > 60);
    if (splittableTasks.length > 0) {
      const task = splittableTasks[Math.floor(Math.random() * splittableTasks.length)];
      const current = newState.splitDecisions.get(task.id)!;
      newState.splitDecisions.set(task.id, {
        split: !current.split,
        chunks: current.split ? 1 : Math.min(Math.ceil(task.durationMins / task.minChunkMins), 4),
      });
      move = { type: 'toggleSplit', taskId: task.id };
    } else {
      // Fallback to swap
      const i = Math.floor(Math.random() * Math.max(1, newState.taskOrder.length));
      const j = (i + 1) % Math.max(1, newState.taskOrder.length);
      if (newState.taskOrder.length >= 2) {
        [newState.taskOrder[i], newState.taskOrder[j]] = [newState.taskOrder[j], newState.taskOrder[i]];
      }
      move = { type: 'swap', index1: i, index2: j };
    }
  }
  
  return { state: newState, move };
}

/**
 * Main Simulated Annealing optimizer
 */
export function optimizeSchedule(
  tasks: ScheduleTask[],
  config: SchedulerConfig,
  lockedBlocks: ScheduleBlock[] = []
): ScheduleResult {
  const startTime = Date.now();
  
  if (tasks.length === 0) {
    return {
      schedule: { blocks: lockedBlocks, unscheduledTasks: [] },
      score: {
        totalScore: 0,
        deadlineViolations: 0,
        contextSwitches: 0,
        fragmentationPenalty: 0,
        energyMismatch: 0,
        aversionBonus: 0,
        disruptionCost: 0,
        bufferPenalty: 0,
        lateness: 0,
      },
      explanations: new Map(),
      iterations: 0,
      timeMs: 0,
    };
  }
  
  // Initialize
  let currentState = generateInitialState(tasks);
  let currentSchedule = stateToSchedule(currentState, tasks, config, lockedBlocks);
  let currentScore = calculateScore(currentSchedule, config);
  
  let bestState = currentState;
  let bestSchedule = currentSchedule;
  let bestScore = currentScore;
  
  let temperature = INITIAL_TEMPERATURE;
  let iterations = 0;
  
  // Main SA loop
  while (
    temperature > MIN_TEMPERATURE &&
    iterations < MAX_ITERATIONS &&
    Date.now() - startTime < MAX_TIME_MS
  ) {
    // Generate neighbor
    const { state: neighborState } = generateNeighbor(currentState, tasks);
    const neighborSchedule = stateToSchedule(neighborState, tasks, config, lockedBlocks);
    const neighborScore = calculateScore(neighborSchedule, config);
    
    // Calculate acceptance probability
    const delta = neighborScore.totalScore - currentScore.totalScore;
    const acceptanceProbability = delta < 0 ? 1 : Math.exp(-delta / temperature);
    
    // Accept or reject
    if (Math.random() < acceptanceProbability) {
      currentState = neighborState;
      currentSchedule = neighborSchedule;
      currentScore = neighborScore;
      
      // Update best if improved
      if (currentScore.totalScore < bestScore.totalScore) {
        bestState = currentState;
        bestSchedule = currentSchedule;
        bestScore = currentScore;
      }
    }
    
    // Cool down
    temperature *= COOLING_RATE;
    iterations++;
  }
  
  // Generate explanations for each block
  const explanations = new Map<string, PlacementReason[]>();
  for (const block of bestSchedule.blocks) {
    if (block.blockType === 'task' && block.taskId) {
      explanations.set(block.id, getPlacementReasons(block, bestSchedule, config));
    }
  }
  
  return {
    schedule: bestSchedule,
    score: bestScore,
    explanations,
    iterations,
    timeMs: Date.now() - startTime,
  };
}

/**
 * Replan around locked blocks (for skip/edit scenarios)
 */
export function replanSchedule(
  tasks: ScheduleTask[],
  config: SchedulerConfig,
  existingBlocks: ScheduleBlock[],
  currentTime: Date
): ScheduleResult {
  // Identify locked blocks (completed, in progress, or manually locked)
  const lockedBlocks = existingBlocks.filter(
    (b) =>
      b.isLocked ||
      b.status === 'completed' ||
      b.status === 'in_progress' ||
      b.endTime <= currentTime
  );
  
  // Get tasks that still need scheduling
  const scheduledTaskIds = new Set(
    lockedBlocks.filter((b) => b.taskId).map((b) => b.taskId!)
  );
  const remainingTasks = tasks.filter(
    (t) => !scheduledTaskIds.has(t.id) && t.durationMins > 0
  );
  
  // Optimize remaining tasks around locked blocks
  return optimizeSchedule(remainingTasks, config, lockedBlocks);
}
