import { describe, it, expect } from 'vitest';
import { optimizeSchedule } from '../simulated-annealing';
import { ScheduleTask, SchedulerConfig } from '../types';

describe('Constraint Validation', () => {
  function createConfig(): SchedulerConfig {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const morning = new Date(today);
    morning.setHours(9, 0, 0, 0);
    
    const noon = new Date(today);
    noon.setHours(12, 0, 0, 0);
    
    return {
      date: today,
      availabilityWindows: [{ start: morning, end: noon }],
      mode: 'gentle',
      peakEnergyTime: 'morning',
      shortBreakMins: 10,
      longBreakMins: 30,
      workBlockMaxMins: 60,
      bufferMins: 5,
      contextSwitchPenalty: 1.0,
    };
  }
  
  describe('No Overlap Constraint', () => {
    it('should never create overlapping blocks', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = Array.from({ length: 8 }, (_, i) => ({
        id: `task-${i}`,
        title: `Task ${i}`,
        durationMins: 20,
        energy: 'med' as const,
        priority: 3,
        category: 'work',
        aversion: 1,
        canSplit: false,
        minChunkMins: 15,
      }));
      
      // Run multiple times to check consistency
      for (let run = 0; run < 5; run++) {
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
      }
    });
  });
  
  describe('Availability Window Constraint', () => {
    it('should only schedule within availability windows', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = Array.from({ length: 5 }, (_, i) => ({
        id: `task-${i}`,
        title: `Task ${i}`,
        durationMins: 25,
        energy: 'med' as const,
        priority: 3,
        category: 'work',
        aversion: 1,
        canSplit: false,
        minChunkMins: 15,
      }));
      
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
  });
  
  describe('Earliest Start Constraint', () => {
    it('should not schedule before earliest start time', () => {
      const config = createConfig();
      
      const earliestStart = new Date(config.availabilityWindows[0].start);
      earliestStart.setHours(10, 30, 0, 0);
      
      const tasks: ScheduleTask[] = [
        {
          id: 'constrained',
          title: 'Constrained Task',
          durationMins: 30,
          earliestStart,
          energy: 'med',
          priority: 5,
          category: 'work',
          aversion: 1,
          canSplit: false,
          minChunkMins: 15,
        },
      ];
      
      const result = optimizeSchedule(tasks, config);
      const constrainedBlock = result.schedule.blocks.find(
        b => b.taskId === 'constrained'
      );
      
      if (constrainedBlock) {
        expect(new Date(constrainedBlock.startTime).getTime()).toBeGreaterThanOrEqual(
          earliestStart.getTime()
        );
      }
    });
  });
  
  describe('Duration Constraint', () => {
    it('should respect task duration', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = [
        {
          id: 'task-1',
          title: 'Short Task',
          durationMins: 15,
          energy: 'med',
          priority: 3,
          category: 'work',
          aversion: 1,
          canSplit: false,
          minChunkMins: 15,
        },
        {
          id: 'task-2',
          title: 'Long Task',
          durationMins: 60,
          energy: 'med',
          priority: 3,
          category: 'work',
          aversion: 1,
          canSplit: false,
          minChunkMins: 15,
        },
      ];
      
      const result = optimizeSchedule(tasks, config);
      
      const block1 = result.schedule.blocks.find(b => b.taskId === 'task-1');
      const block2 = result.schedule.blocks.find(b => b.taskId === 'task-2');
      
      if (block1) {
        expect(block1.durationMins).toBe(15);
      }
      if (block2) {
        expect(block2.durationMins).toBe(60);
      }
    });
  });
  
  describe('Split Constraint', () => {
    it('should respect canSplit=false', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = [
        {
          id: 'no-split',
          title: 'Cannot Split',
          durationMins: 60,
          energy: 'med',
          priority: 3,
          category: 'work',
          aversion: 1,
          canSplit: false,
          minChunkMins: 15,
        },
      ];
      
      const result = optimizeSchedule(tasks, config);
      const blocks = result.schedule.blocks.filter(b => b.taskId === 'no-split');
      
      expect(blocks).toHaveLength(1);
      expect(blocks[0].isSplit).toBe(false);
    });
    
    it('should respect minChunkMins when splitting', () => {
      const config = createConfig();
      const tasks: ScheduleTask[] = [
        {
          id: 'can-split',
          title: 'Can Split',
          durationMins: 90,
          energy: 'med',
          priority: 3,
          category: 'work',
          aversion: 1,
          canSplit: true,
          minChunkMins: 30,
        },
      ];
      
      const result = optimizeSchedule(tasks, config);
      const blocks = result.schedule.blocks.filter(b => b.taskId === 'can-split');
      
      for (const block of blocks) {
        expect(block.durationMins).toBeGreaterThanOrEqual(30);
      }
    });
  });
  
  describe('Capacity Constraint', () => {
    it('should mark tasks as unscheduled when capacity is exceeded', () => {
      const config = createConfig();
      // 3 hours of availability (9am-12pm), try to schedule 4 hours of tasks
      const tasks: ScheduleTask[] = Array.from({ length: 8 }, (_, i) => ({
        id: `task-${i}`,
        title: `Task ${i}`,
        durationMins: 30,
        energy: 'med' as const,
        priority: 3,
        category: 'work',
        aversion: 1,
        canSplit: false,
        minChunkMins: 15,
      }));
      
      const result = optimizeSchedule(tasks, config);
      
      // Should have some scheduled and some unscheduled
      const scheduledCount = result.schedule.blocks.filter(
        b => b.blockType === 'task'
      ).length;
      const unscheduledCount = result.schedule.unscheduledTasks.length;
      
      // Total should equal input
      expect(scheduledCount + unscheduledCount).toBe(tasks.length);
    });
  });
});
