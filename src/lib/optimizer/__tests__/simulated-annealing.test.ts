import { describe, it, expect } from 'vitest';
import { optimizeSchedule, replanSchedule } from '../simulated-annealing';
import { ScheduleTask, SchedulerConfig, ScheduleBlock, TimeWindow } from '../types';

// Helper to create tasks
function createTasks(count: number): ScheduleTask[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `task-${i + 1}`,
    title: `Task ${i + 1}`,
    durationMins: 30,
    energy: ['low', 'med', 'high'][i % 3] as 'low' | 'med' | 'high',
    priority: (i % 5) + 1,
    category: ['work', 'personal', 'health'][i % 3],
    aversion: (i % 5) + 1,
    canSplit: false,
    minChunkMins: 15,
  }));
}

// Helper to create config
function createConfig(): SchedulerConfig {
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
    bufferMins: 5,
    contextSwitchPenalty: 1.0,
  };
}

describe('Simulated Annealing Optimizer', () => {
  describe('optimizeSchedule', () => {
    it('should return empty schedule for no tasks', () => {
      const config = createConfig();
      const result = optimizeSchedule([], config);
      
      expect(result.schedule.blocks).toHaveLength(0);
      expect(result.schedule.unscheduledTasks).toHaveLength(0);
      expect(result.iterations).toBe(0);
    });
    
    it('should schedule a single task', () => {
      const config = createConfig();
      const tasks = createTasks(1);
      
      const result = optimizeSchedule(tasks, config);
      
      expect(result.schedule.blocks.length).toBeGreaterThan(0);
      const taskBlocks = result.schedule.blocks.filter(b => b.blockType === 'task');
      expect(taskBlocks).toHaveLength(1);
      expect(taskBlocks[0].taskId).toBe('task-1');
    });
    
    it('should schedule multiple tasks', () => {
      const config = createConfig();
      const tasks = createTasks(5);
      
      const result = optimizeSchedule(tasks, config);
      
      const taskBlocks = result.schedule.blocks.filter(b => b.blockType === 'task');
      expect(taskBlocks.length).toBe(5);
    });
    
    it('should not create overlapping blocks', () => {
      const config = createConfig();
      const tasks = createTasks(10);
      
      const result = optimizeSchedule(tasks, config);
      const blocks = result.schedule.blocks;
      
      for (let i = 0; i < blocks.length; i++) {
        for (let j = i + 1; j < blocks.length; j++) {
          const a = blocks[i];
          const b = blocks[j];
          
          const aStart = new Date(a.startTime).getTime();
          const aEnd = new Date(a.endTime).getTime();
          const bStart = new Date(b.startTime).getTime();
          const bEnd = new Date(b.endTime).getTime();
          
          const overlaps = aStart < bEnd && bStart < aEnd;
          expect(overlaps).toBe(false);
        }
      }
    });
    
    it('should respect availability windows', () => {
      const config = createConfig();
      const tasks = createTasks(5);
      
      const result = optimizeSchedule(tasks, config);
      
      for (const block of result.schedule.blocks) {
        const blockStart = new Date(block.startTime);
        const blockEnd = new Date(block.endTime);
        
        const isWithinWindow = config.availabilityWindows.some(
          (w) => blockStart >= w.start && blockEnd <= w.end
        );
        
        expect(isWithinWindow).toBe(true);
      }
    });
    
    it('should complete within time limit', () => {
      const config = createConfig();
      const tasks = createTasks(30);
      
      const start = Date.now();
      const result = optimizeSchedule(tasks, config);
      const elapsed = Date.now() - start;
      
      expect(elapsed).toBeLessThan(5000); // 5 seconds max
      expect(result.timeMs).toBeLessThan(5000);
    });
    
    it('should provide score breakdown', () => {
      const config = createConfig();
      const tasks = createTasks(5);
      
      const result = optimizeSchedule(tasks, config);
      
      expect(result.score).toHaveProperty('totalScore');
      expect(result.score).toHaveProperty('deadlineViolations');
      expect(result.score).toHaveProperty('contextSwitches');
      expect(result.score).toHaveProperty('fragmentationPenalty');
      expect(result.score).toHaveProperty('energyMismatch');
    });
    
    it('should provide explanations for blocks', () => {
      const config = createConfig();
      const tasks = createTasks(3);
      
      const result = optimizeSchedule(tasks, config);
      
      const taskBlocks = result.schedule.blocks.filter(b => b.blockType === 'task');
      expect(result.explanations.size).toBeGreaterThan(0);
    });
    
    it('should handle tasks with deadlines', () => {
      const config = createConfig();
      const deadline = new Date(config.availabilityWindows[0].start);
      deadline.setHours(11, 0, 0, 0);
      
      const tasks: ScheduleTask[] = [
        {
          id: 'urgent',
          title: 'Urgent Task',
          durationMins: 30,
          deadline,
          energy: 'med',
          priority: 5,
          category: 'work',
          aversion: 1,
          canSplit: false,
          minChunkMins: 15,
        },
        ...createTasks(3),
      ];
      
      const result = optimizeSchedule(tasks, config);
      const urgentBlock = result.schedule.blocks.find(b => b.taskId === 'urgent');
      
      expect(urgentBlock).toBeDefined();
      if (urgentBlock) {
        expect(new Date(urgentBlock.endTime).getTime()).toBeLessThanOrEqual(
          deadline.getTime() + 60000 // Allow 1 minute tolerance
        );
      }
    });
    
    it('should handle splittable tasks', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = [
        {
          id: 'splittable',
          title: 'Long Task',
          durationMins: 120,
          energy: 'med',
          priority: 3,
          category: 'work',
          aversion: 1,
          canSplit: true,
          minChunkMins: 30,
        },
      ];
      
      const result = optimizeSchedule(tasks, config);
      const splitBlocks = result.schedule.blocks.filter(
        b => b.taskId === 'splittable'
      );
      
      // Should either have one block or multiple split blocks
      expect(splitBlocks.length).toBeGreaterThanOrEqual(1);
      
      // Total duration should match
      const totalDuration = splitBlocks.reduce((sum, b) => sum + b.durationMins, 0);
      expect(totalDuration).toBe(120);
    });
  });
  
  describe('replanSchedule', () => {
    it('should preserve locked blocks', () => {
      const config = createConfig();
      const tasks = createTasks(5);
      
      // First, create an initial schedule
      const initial = optimizeSchedule(tasks, config);
      
      // Lock the first block
      const lockedBlocks = initial.schedule.blocks
        .filter(b => b.blockType === 'task')
        .slice(0, 1)
        .map(b => ({ ...b, isLocked: true, status: 'completed' as const }));
      
      // Replan
      const remainingTasks = tasks.filter(
        t => !lockedBlocks.some(b => b.taskId === t.id)
      );
      
      const result = replanSchedule(
        remainingTasks,
        config,
        lockedBlocks,
        new Date()
      );
      
      // Locked block should still be there
      const lockedInResult = result.schedule.blocks.find(
        b => b.id === lockedBlocks[0].id
      );
      expect(lockedInResult).toBeDefined();
      expect(lockedInResult?.isLocked).toBe(true);
    });
    
    it('should schedule remaining tasks around locked blocks', () => {
      const config = createConfig();
      
      const lockedStart = new Date(config.availabilityWindows[0].start);
      lockedStart.setHours(9, 30, 0, 0);
      const lockedEnd = new Date(lockedStart.getTime() + 30 * 60000);
      
      const lockedBlocks: ScheduleBlock[] = [
        {
          id: 'locked-1',
          taskId: 'completed-task',
          startTime: lockedStart,
          endTime: lockedEnd,
          durationMins: 30,
          blockType: 'task',
          isLocked: true,
          isSplit: false,
          status: 'completed',
        },
      ];
      
      const remainingTasks = createTasks(2);
      
      const result = replanSchedule(
        remainingTasks,
        config,
        lockedBlocks,
        new Date()
      );
      
      // New blocks should not overlap with locked block
      for (const block of result.schedule.blocks) {
        if (block.id !== 'locked-1') {
          const blockStart = new Date(block.startTime).getTime();
          const blockEnd = new Date(block.endTime).getTime();
          
          const overlaps =
            blockStart < lockedEnd.getTime() && lockedStart.getTime() < blockEnd;
          expect(overlaps).toBe(false);
        }
      }
    });
  });
});
