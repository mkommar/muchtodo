import { describe, it, expect } from 'vitest';
import {
  calculateScore,
  getEnergyScore,
  isWithinAvailability,
  calculateOverlap,
  getDeadlinePenalty,
  WEIGHTS,
} from '../scoring';
import { ScheduleState, ScheduleBlock, ScheduleTask, SchedulerConfig } from '../types';

// Helper to create a test task
function createTask(overrides: Partial<ScheduleTask> = {}): ScheduleTask {
  return {
    id: 'task-1',
    title: 'Test Task',
    durationMins: 30,
    energy: 'med',
    priority: 3,
    category: 'general',
    aversion: 1,
    canSplit: false,
    minChunkMins: 15,
    ...overrides,
  };
}

// Helper to create a test block
function createBlock(overrides: Partial<ScheduleBlock> = {}): ScheduleBlock {
  const now = new Date();
  now.setHours(10, 0, 0, 0);
  const end = new Date(now.getTime() + 30 * 60000);
  
  return {
    id: 'block-1',
    taskId: 'task-1',
    startTime: now,
    endTime: end,
    durationMins: 30,
    blockType: 'task',
    isLocked: false,
    isSplit: false,
    status: 'scheduled',
    ...overrides,
  };
}

// Helper to create test config
function createConfig(overrides: Partial<SchedulerConfig> = {}): SchedulerConfig {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const morning = new Date(today);
  morning.setHours(9, 0, 0, 0);
  
  const noon = new Date(today);
  noon.setHours(12, 0, 0, 0);
  
  const afternoon = new Date(today);
  afternoon.setHours(13, 0, 0, 0);
  
  const evening = new Date(today);
  evening.setHours(17, 30, 0, 0);
  
  return {
    date: today,
    availabilityWindows: [
      { start: morning, end: noon },
      { start: afternoon, end: evening },
    ],
    mode: 'gentle',
    peakEnergyTime: 'morning',
    shortBreakMins: 10,
    longBreakMins: 30,
    workBlockMaxMins: 60,
    bufferMins: 10,
    contextSwitchPenalty: 1.0,
    ...overrides,
  };
}

describe('Scoring Functions', () => {
  describe('getEnergyScore', () => {
    it('should give positive score for matching energy levels', () => {
      const task = createTask({ energy: 'high' });
      const morningTime = new Date();
      morningTime.setHours(10, 0, 0, 0);
      
      const score = getEnergyScore(task, morningTime, 'morning');
      expect(score).toBeGreaterThan(0);
    });
    
    it('should give negative score for mismatched energy levels', () => {
      const task = createTask({ energy: 'high' });
      const eveningTime = new Date();
      eveningTime.setHours(20, 0, 0, 0);
      
      const score = getEnergyScore(task, eveningTime, 'morning');
      expect(score).toBeLessThan(0);
    });
    
    it('should handle low energy tasks in low energy times', () => {
      const task = createTask({ energy: 'low' });
      const eveningTime = new Date();
      eveningTime.setHours(20, 0, 0, 0);
      
      const score = getEnergyScore(task, eveningTime, 'morning');
      expect(score).toBeGreaterThanOrEqual(0);
    });
  });
  
  describe('isWithinAvailability', () => {
    it('should return true for block within availability window', () => {
      const config = createConfig();
      const blockStart = new Date();
      blockStart.setHours(10, 0, 0, 0);
      const blockEnd = new Date(blockStart.getTime() + 30 * 60000);
      
      const block = createBlock({
        startTime: blockStart,
        endTime: blockEnd,
      });
      
      const result = isWithinAvailability(block, config.availabilityWindows);
      expect(result).toBe(true);
    });
    
    it('should return false for block outside availability window', () => {
      const config = createConfig();
      const blockStart = new Date();
      blockStart.setHours(8, 0, 0, 0);
      const blockEnd = new Date(blockStart.getTime() + 30 * 60000);
      
      const block = createBlock({
        startTime: blockStart,
        endTime: blockEnd,
      });
      
      const result = isWithinAvailability(block, config.availabilityWindows);
      expect(result).toBe(false);
    });
    
    it('should return false for block spanning across windows', () => {
      const config = createConfig();
      const blockStart = new Date();
      blockStart.setHours(11, 30, 0, 0);
      const blockEnd = new Date(blockStart.getTime() + 90 * 60000); // 1.5 hours - crosses noon
      
      const block = createBlock({
        startTime: blockStart,
        endTime: blockEnd,
        durationMins: 90,
      });
      
      const result = isWithinAvailability(block, config.availabilityWindows);
      expect(result).toBe(false);
    });
  });
  
  describe('calculateOverlap', () => {
    it('should return 0 for non-overlapping blocks', () => {
      const block1Start = new Date();
      block1Start.setHours(10, 0, 0, 0);
      const block1End = new Date(block1Start.getTime() + 30 * 60000);
      
      const block2Start = new Date();
      block2Start.setHours(11, 0, 0, 0);
      const block2End = new Date(block2Start.getTime() + 30 * 60000);
      
      const block1 = createBlock({ startTime: block1Start, endTime: block1End });
      const block2 = createBlock({
        id: 'block-2',
        startTime: block2Start,
        endTime: block2End,
      });
      
      expect(calculateOverlap(block1, block2)).toBe(0);
    });
    
    it('should return correct overlap for overlapping blocks', () => {
      const block1Start = new Date();
      block1Start.setHours(10, 0, 0, 0);
      const block1End = new Date(block1Start.getTime() + 30 * 60000);
      
      const block2Start = new Date();
      block2Start.setHours(10, 15, 0, 0);
      const block2End = new Date(block2Start.getTime() + 30 * 60000);
      
      const block1 = createBlock({ startTime: block1Start, endTime: block1End });
      const block2 = createBlock({
        id: 'block-2',
        startTime: block2Start,
        endTime: block2End,
      });
      
      expect(calculateOverlap(block1, block2)).toBe(15);
    });
  });
  
  describe('getDeadlinePenalty', () => {
    it('should return 0 for task without deadline', () => {
      const task = createTask({ deadline: undefined });
      const block = createBlock({ task });
      
      expect(getDeadlinePenalty(block, task)).toBe(0);
    });
    
    it('should return 0 for task finishing before deadline', () => {
      const deadline = new Date();
      deadline.setHours(15, 0, 0, 0);
      
      const task = createTask({ deadline });
      
      const blockEnd = new Date();
      blockEnd.setHours(14, 0, 0, 0);
      
      const block = createBlock({
        endTime: blockEnd,
        task,
      });
      
      expect(getDeadlinePenalty(block, task)).toBe(0);
    });
    
    it('should return penalty for task finishing after deadline', () => {
      const deadline = new Date();
      deadline.setHours(12, 0, 0, 0);
      
      const task = createTask({ deadline });
      
      const blockEnd = new Date();
      blockEnd.setHours(14, 0, 0, 0);
      
      const block = createBlock({
        endTime: blockEnd,
        task,
      });
      
      const penalty = getDeadlinePenalty(block, task);
      expect(penalty).toBeGreaterThan(0);
      expect(penalty).toBeGreaterThan(WEIGHTS.DEADLINE_VIOLATION_BASE);
    });
  });
  
  describe('calculateScore', () => {
    it('should return zero score for empty schedule', () => {
      const config = createConfig();
      const state: ScheduleState = {
        blocks: [],
        unscheduledTasks: [],
      };
      
      const score = calculateScore(state, config);
      expect(score.totalScore).toBe(0);
    });
    
    it('should penalize overlapping blocks', () => {
      const config = createConfig();
      
      const blockStart = new Date();
      blockStart.setHours(10, 0, 0, 0);
      
      const block1 = createBlock({
        id: 'block-1',
        startTime: blockStart,
        endTime: new Date(blockStart.getTime() + 30 * 60000),
      });
      
      const block2 = createBlock({
        id: 'block-2',
        startTime: new Date(blockStart.getTime() + 15 * 60000),
        endTime: new Date(blockStart.getTime() + 45 * 60000),
      });
      
      const state: ScheduleState = {
        blocks: [block1, block2],
        unscheduledTasks: [],
      };
      
      const score = calculateScore(state, config);
      expect(score.totalScore).toBeGreaterThan(0);
    });
    
    it('should penalize context switches', () => {
      const config = createConfig();
      
      const task1 = createTask({ id: 'task-1', category: 'work' });
      const task2 = createTask({ id: 'task-2', category: 'personal' });
      
      const blockStart = new Date();
      blockStart.setHours(10, 0, 0, 0);
      
      const block1 = createBlock({
        id: 'block-1',
        taskId: 'task-1',
        task: task1,
        startTime: blockStart,
        endTime: new Date(blockStart.getTime() + 30 * 60000),
      });
      
      const block2 = createBlock({
        id: 'block-2',
        taskId: 'task-2',
        task: task2,
        startTime: new Date(blockStart.getTime() + 30 * 60000),
        endTime: new Date(blockStart.getTime() + 60 * 60000),
      });
      
      const state: ScheduleState = {
        blocks: [block1, block2],
        unscheduledTasks: [],
      };
      
      const score = calculateScore(state, config);
      expect(score.contextSwitches).toBeGreaterThan(0);
    });
    
    it('should not penalize same category tasks', () => {
      const config = createConfig();
      
      const task1 = createTask({ id: 'task-1', category: 'work' });
      const task2 = createTask({ id: 'task-2', category: 'work' });
      
      const blockStart = new Date();
      blockStart.setHours(10, 0, 0, 0);
      
      const block1 = createBlock({
        id: 'block-1',
        taskId: 'task-1',
        task: task1,
        startTime: blockStart,
        endTime: new Date(blockStart.getTime() + 30 * 60000),
      });
      
      const block2 = createBlock({
        id: 'block-2',
        taskId: 'task-2',
        task: task2,
        startTime: new Date(blockStart.getTime() + 30 * 60000),
        endTime: new Date(blockStart.getTime() + 60 * 60000),
      });
      
      const state: ScheduleState = {
        blocks: [block1, block2],
        unscheduledTasks: [],
      };
      
      const score = calculateScore(state, config);
      expect(score.contextSwitches).toBe(0);
    });
  });
});
