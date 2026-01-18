/**
 * Scoring functions for the scheduler optimizer
 * 
 * The objective function combines hard and soft constraints:
 * - Hard: no overlap, within availability, deadlines (very high penalty)
 * - Soft: context switches, fragmentation, energy mismatch, aversion placement
 */

import {
  ScheduleBlock,
  ScheduleState,
  SchedulerConfig,
  ScoreBreakdown,
  ScheduleTask,
  PlacementReason,
} from './types';

// Weight configuration - these can be tuned
export const WEIGHTS = {
  // Hard constraint penalties (very high)
  OVERLAP_PENALTY: 10000,
  OUTSIDE_AVAILABILITY_PENALTY: 10000,
  DEADLINE_VIOLATION_BASE: 5000,
  DEADLINE_VIOLATION_PER_HOUR: 1000,
  
  // Soft penalties
  CONTEXT_SWITCH_PENALTY: 50,
  FRAGMENTATION_PER_SPLIT: 30,
  ENERGY_MISMATCH: 40,
  AVERSION_EARLY_BONUS: 25, // bonus for scheduling high-aversion early
  PRIORITY_WEIGHT: 20,
  DISRUPTION_PER_MOVE: 100, // for replanning
  
  // Mode-specific
  GENTLE_BUFFER_BONUS: 10,
  SPRINT_EFFICIENCY_BONUS: 15,
};

/**
 * Calculate the energy score for a task at a given time
 * Higher is better (less penalty)
 */
export function getEnergyScore(
  task: ScheduleTask,
  blockStart: Date,
  peakEnergyTime: 'morning' | 'afternoon' | 'evening'
): number {
  const hour = blockStart.getHours();
  
  // Define energy availability by time of day
  let timeEnergy: 'low' | 'med' | 'high';
  
  if (peakEnergyTime === 'morning') {
    if (hour >= 8 && hour < 12) timeEnergy = 'high';
    else if (hour >= 12 && hour < 15) timeEnergy = 'med';
    else timeEnergy = 'low';
  } else if (peakEnergyTime === 'afternoon') {
    if (hour >= 13 && hour < 17) timeEnergy = 'high';
    else if (hour >= 10 && hour < 13) timeEnergy = 'med';
    else timeEnergy = 'low';
  } else {
    // evening
    if (hour >= 18 && hour < 22) timeEnergy = 'high';
    else if (hour >= 15 && hour < 18) timeEnergy = 'med';
    else timeEnergy = 'low';
  }
  
  // Compare task energy requirement with available energy
  const energyMap = { low: 1, med: 2, high: 3 };
  const taskLevel = energyMap[task.energy];
  const availableLevel = energyMap[timeEnergy];
  
  // Penalty for mismatch (high energy task in low energy time)
  const diff = taskLevel - availableLevel;
  if (diff > 0) {
    return -WEIGHTS.ENERGY_MISMATCH * diff;
  }
  
  // Slight bonus for good match
  return WEIGHTS.ENERGY_MISMATCH * 0.5 * (availableLevel - taskLevel + 1);
}

/**
 * Check if a block is within any availability window
 */
export function isWithinAvailability(
  block: ScheduleBlock,
  windows: { start: Date; end: Date }[]
): boolean {
  return windows.some(
    (w) => block.startTime >= w.start && block.endTime <= w.end
  );
}

/**
 * Calculate overlap between two blocks in minutes
 */
export function calculateOverlap(block1: ScheduleBlock, block2: ScheduleBlock): number {
  const start = Math.max(block1.startTime.getTime(), block2.startTime.getTime());
  const end = Math.min(block1.endTime.getTime(), block2.endTime.getTime());
  const overlapMs = Math.max(0, end - start);
  return Math.floor(overlapMs / 60000);
}

/**
 * Calculate deadline violation penalty
 */
export function getDeadlinePenalty(block: ScheduleBlock, task: ScheduleTask): number {
  if (!task.deadline) return 0;
  
  const lateMs = block.endTime.getTime() - task.deadline.getTime();
  if (lateMs <= 0) return 0; // On time
  
  const lateHours = lateMs / (1000 * 60 * 60);
  return WEIGHTS.DEADLINE_VIOLATION_BASE + WEIGHTS.DEADLINE_VIOLATION_PER_HOUR * lateHours;
}

/**
 * Calculate the full score for a schedule state
 * Lower score is better (we minimize penalties)
 */
export function calculateScore(
  state: ScheduleState,
  config: SchedulerConfig,
  lockedBlockIds: Set<string> = new Set()
): ScoreBreakdown {
  const breakdown: ScoreBreakdown = {
    totalScore: 0,
    deadlineViolations: 0,
    contextSwitches: 0,
    fragmentationPenalty: 0,
    energyMismatch: 0,
    aversionBonus: 0,
    disruptionCost: 0,
    bufferPenalty: 0,
    lateness: 0,
  };
  
  const taskBlocks = state.blocks.filter((b) => b.blockType === 'task' && b.task);
  
  // Check overlaps (hard constraint)
  for (let i = 0; i < state.blocks.length; i++) {
    for (let j = i + 1; j < state.blocks.length; j++) {
      const overlap = calculateOverlap(state.blocks[i], state.blocks[j]);
      if (overlap > 0) {
        breakdown.totalScore += WEIGHTS.OVERLAP_PENALTY * overlap;
      }
    }
  }
  
  // Check availability (hard constraint)
  for (const block of state.blocks) {
    if (!isWithinAvailability(block, config.availabilityWindows)) {
      breakdown.totalScore += WEIGHTS.OUTSIDE_AVAILABILITY_PENALTY;
    }
  }
  
  // Deadline violations
  for (const block of taskBlocks) {
    if (block.task) {
      const penalty = getDeadlinePenalty(block, block.task);
      breakdown.deadlineViolations += penalty;
      if (penalty > 0) {
        const lateMs = block.endTime.getTime() - (block.task.deadline?.getTime() || 0);
        breakdown.lateness += Math.max(0, lateMs / 60000); // in minutes
      }
    }
  }
  
  // Context switches
  let prevCategory = '';
  for (const block of taskBlocks) {
    if (block.task && prevCategory && block.task.category !== prevCategory) {
      breakdown.contextSwitches += WEIGHTS.CONTEXT_SWITCH_PENALTY * config.contextSwitchPenalty;
    }
    prevCategory = block.task?.category || '';
  }
  
  // Fragmentation (split penalty)
  const splitCounts = new Map<string, number>();
  for (const block of taskBlocks) {
    if (block.isSplit && block.taskId) {
      splitCounts.set(block.taskId, (splitCounts.get(block.taskId) || 0) + 1);
    }
  }
  for (const count of splitCounts.values()) {
    if (count > 1) {
      breakdown.fragmentationPenalty += WEIGHTS.FRAGMENTATION_PER_SPLIT * (count - 1);
    }
  }
  
  // Energy mismatch and aversion bonus
  let blockIndex = 0;
  for (const block of taskBlocks) {
    if (block.task) {
      // Energy score
      const energyScore = getEnergyScore(block.task, block.startTime, config.peakEnergyTime);
      breakdown.energyMismatch -= energyScore; // Negative score = penalty
      
      // Aversion bonus (high aversion tasks scheduled early get bonus)
      if (block.task.aversion >= 3) {
        const positionBonus = (taskBlocks.length - blockIndex) / taskBlocks.length;
        breakdown.aversionBonus -= WEIGHTS.AVERSION_EARLY_BONUS * block.task.aversion * positionBonus;
      }
    }
    blockIndex++;
  }
  
  // Mode-specific adjustments
  if (config.mode === 'gentle') {
    // Bonus for having buffers between tasks
    const breakBlocks = state.blocks.filter((b) => b.blockType === 'break' || b.blockType === 'buffer');
    breakdown.bufferPenalty -= WEIGHTS.GENTLE_BUFFER_BONUS * breakBlocks.length;
  } else {
    // Sprint mode: bonus for efficiency (less idle time)
    const totalTaskTime = taskBlocks.reduce((sum, b) => sum + b.durationMins, 0);
    const totalAvailable = config.availabilityWindows.reduce(
      (sum, w) => sum + (w.end.getTime() - w.start.getTime()) / 60000,
      0
    );
    const efficiency = totalTaskTime / totalAvailable;
    breakdown.bufferPenalty -= WEIGHTS.SPRINT_EFFICIENCY_BONUS * efficiency * 10;
  }
  
  // Sum up total score (lower is better)
  breakdown.totalScore += 
    breakdown.deadlineViolations +
    breakdown.contextSwitches +
    breakdown.fragmentationPenalty +
    breakdown.energyMismatch +
    breakdown.aversionBonus +
    breakdown.disruptionCost +
    breakdown.bufferPenalty;
  
  return breakdown;
}

/**
 * Generate placement reasons for a block
 */
export function getPlacementReasons(
  block: ScheduleBlock,
  state: ScheduleState,
  config: SchedulerConfig
): PlacementReason[] {
  const reasons: PlacementReason[] = [];
  
  if (!block.task) return reasons;
  
  const task = block.task;
  
  // Deadline reason
  if (task.deadline) {
    const hoursUntilDeadline = (task.deadline.getTime() - block.endTime.getTime()) / (1000 * 60 * 60);
    if (hoursUntilDeadline < 24) {
      reasons.push({
        type: 'deadline',
        description: `Due ${hoursUntilDeadline < 0 ? 'OVERDUE' : `in ${Math.round(hoursUntilDeadline)}h`}`,
        score: hoursUntilDeadline < 0 ? 100 : Math.max(0, 50 - hoursUntilDeadline * 2),
      });
    }
  }
  
  // Energy match reason
  const energyScore = getEnergyScore(task, block.startTime, config.peakEnergyTime);
  if (energyScore > 0) {
    reasons.push({
      type: 'energy',
      description: `Good energy match for ${task.energy}-energy task`,
      score: energyScore,
    });
  }
  
  // Aversion reason
  if (task.aversion >= 3) {
    const taskBlocks = state.blocks.filter((b) => b.blockType === 'task');
    const position = taskBlocks.findIndex((b) => b.id === block.id);
    if (position < taskBlocks.length / 3) {
      reasons.push({
        type: 'aversion',
        description: 'High-dread task placed early (eat the frog!)',
        score: 30,
      });
    }
  }
  
  // Priority reason
  if (task.priority >= 4) {
    reasons.push({
      type: 'priority',
      description: `High priority (${task.priority}/5)`,
      score: task.priority * 10,
    });
  }
  
  // Context grouping reason
  const taskBlocks = state.blocks.filter((b) => b.blockType === 'task');
  const blockIndex = taskBlocks.findIndex((b) => b.id === block.id);
  if (blockIndex > 0) {
    const prevBlock = taskBlocks[blockIndex - 1];
    if (prevBlock.task?.category === task.category) {
      reasons.push({
        type: 'context',
        description: `Grouped with other "${task.category}" tasks`,
        score: 20,
      });
    }
  }
  
  // Sort by score and return top 3
  return reasons.sort((a, b) => b.score - a.score).slice(0, 3);
}
