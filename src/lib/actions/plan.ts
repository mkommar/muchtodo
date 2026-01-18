'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db/client';
import {
  optimizeSchedule,
  replanSchedule,
  ScheduleTask,
  SchedulerConfig,
  ScheduleBlock,
  TimeWindow,
} from '@/lib/optimizer';
import { parseTimeOnDay, formatDate } from '@/lib/utils/date';
import { startOfDay, endOfDay } from 'date-fns';

interface AvailabilityWindow {
  start: string;
  end: string;
}

export async function getSettings() {
  let settings = await prisma.settings.findUnique({
    where: { id: 'default' },
  });
  
  if (!settings) {
    settings = await prisma.settings.create({
      data: { id: 'default' },
    });
  }
  
  return {
    ...settings,
    availabilityWindows: JSON.parse(settings.availabilityWindows) as AvailabilityWindow[],
  };
}

export async function updateSettings(data: {
  availabilityWindows?: AvailabilityWindow[];
  peakEnergyTime?: string;
  shortBreakMins?: number;
  longBreakMins?: number;
  workBlockMaxMins?: number;
  defaultMode?: string;
  gentleBufferMins?: number;
  sprintBufferMins?: number;
  contextSwitchPenalty?: number;
}) {
  const updateData: Record<string, unknown> = { ...data };
  if (data.availabilityWindows) {
    updateData.availabilityWindows = JSON.stringify(data.availabilityWindows);
  }
  
  const settings = await prisma.settings.upsert({
    where: { id: 'default' },
    create: { id: 'default', ...updateData },
    update: updateData,
  });
  
  revalidatePath('/settings');
  revalidatePath('/plan');
  
  return {
    ...settings,
    availabilityWindows: JSON.parse(settings.availabilityWindows) as AvailabilityWindow[],
  };
}

export async function getDayPlan(date: string) {
  const targetDate = new Date(date);
  const dayStart = startOfDay(targetDate);
  const dayEnd = endOfDay(targetDate);
  
  const plan = await prisma.dayPlan.findUnique({
    where: { date: dayStart },
    include: {
      blocks: {
        include: {
          task: true,
        },
        orderBy: { startTime: 'asc' },
      },
    },
  });
  
  return plan;
}

export async function generatePlan(date: string, mode: 'gentle' | 'sprint', taskIds?: string[]) {
  const targetDate = new Date(date);
  const dayStart = startOfDay(targetDate);
  
  // Get settings
  const settings = await getSettings();
  
  // Get tasks to schedule
  const where = taskIds
    ? { id: { in: taskIds }, status: 'pending' }
    : { status: 'pending' };
  
  const dbTasks = await prisma.task.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { deadline: 'asc' }],
  });
  
  // Convert to scheduler format
  const tasks: ScheduleTask[] = dbTasks.map((t) => ({
    id: t.id,
    title: t.title,
    durationMins: t.durationMins,
    deadline: t.deadline || undefined,
    earliestStart: t.earliestStart || undefined,
    energy: t.energy as 'low' | 'med' | 'high',
    priority: t.priority,
    category: t.category,
    aversion: t.aversion,
    canSplit: t.canSplit,
    minChunkMins: t.minChunkMins,
  }));
  
  // Build availability windows for the target date
  const availabilityWindows: TimeWindow[] = settings.availabilityWindows.map((w) => ({
    start: parseTimeOnDay(w.start, targetDate),
    end: parseTimeOnDay(w.end, targetDate),
  }));
  
  // Build config
  const config: SchedulerConfig = {
    date: targetDate,
    availabilityWindows,
    mode,
    peakEnergyTime: settings.peakEnergyTime as 'morning' | 'afternoon' | 'evening',
    shortBreakMins: settings.shortBreakMins,
    longBreakMins: settings.longBreakMins,
    workBlockMaxMins: settings.workBlockMaxMins,
    bufferMins: mode === 'gentle' ? settings.gentleBufferMins : settings.sprintBufferMins,
    contextSwitchPenalty: settings.contextSwitchPenalty,
  };
  
  // Run optimizer
  const result = optimizeSchedule(tasks, config);
  
  // Create or update day plan
  const plan = await prisma.dayPlan.upsert({
    where: { date: dayStart },
    create: {
      date: dayStart,
      mode,
      totalPlanned: result.schedule.blocks
        .filter((b) => b.blockType === 'task')
        .reduce((sum, b) => sum + b.durationMins, 0),
      status: 'draft',
    },
    update: {
      mode,
      totalPlanned: result.schedule.blocks
        .filter((b) => b.blockType === 'task')
        .reduce((sum, b) => sum + b.durationMins, 0),
      status: 'draft',
    },
  });
  
  // Delete old blocks
  await prisma.planBlock.deleteMany({
    where: { dayPlanId: plan.id },
  });
  
  // Create new blocks
  for (const block of result.schedule.blocks) {
    const reasons = result.explanations.get(block.id);
    
    await prisma.planBlock.create({
      data: {
        dayPlanId: plan.id,
        taskId: block.taskId,
        startTime: block.startTime,
        endTime: block.endTime,
        durationMins: block.durationMins,
        blockType: block.blockType,
        status: block.status,
        isLocked: block.isLocked,
        isSplit: block.isSplit,
        splitIndex: block.splitIndex,
        placementReasons: reasons ? JSON.stringify(reasons) : null,
      },
    });
  }
  
  revalidatePath('/plan');
  revalidatePath('/now');
  
  // Return plan with blocks
  return getDayPlan(date);
}

export async function replan(date: string) {
  const targetDate = new Date(date);
  const dayStart = startOfDay(targetDate);
  const now = new Date();
  
  // Get existing plan
  const existingPlan = await prisma.dayPlan.findUnique({
    where: { date: dayStart },
    include: {
      blocks: {
        include: { task: true },
      },
    },
  });
  
  if (!existingPlan) {
    return generatePlan(date, 'gentle');
  }
  
  const settings = await getSettings();
  
  // Get remaining pending tasks
  const dbTasks = await prisma.task.findMany({
    where: { status: 'pending' },
    orderBy: [{ priority: 'desc' }, { deadline: 'asc' }],
  });
  
  const tasks: ScheduleTask[] = dbTasks.map((t) => ({
    id: t.id,
    title: t.title,
    durationMins: t.durationMins,
    deadline: t.deadline || undefined,
    earliestStart: t.earliestStart || undefined,
    energy: t.energy as 'low' | 'med' | 'high',
    priority: t.priority,
    category: t.category,
    aversion: t.aversion,
    canSplit: t.canSplit,
    minChunkMins: t.minChunkMins,
  }));
  
  // Convert existing blocks
  const existingBlocks: ScheduleBlock[] = existingPlan.blocks.map((b) => ({
    id: b.id,
    taskId: b.taskId,
    task: b.task
      ? {
          id: b.task.id,
          title: b.task.title,
          durationMins: b.task.durationMins,
          deadline: b.task.deadline || undefined,
          earliestStart: b.task.earliestStart || undefined,
          energy: b.task.energy as 'low' | 'med' | 'high',
          priority: b.task.priority,
          category: b.task.category,
          aversion: b.task.aversion,
          canSplit: b.task.canSplit,
          minChunkMins: b.task.minChunkMins,
        }
      : undefined,
    startTime: b.startTime,
    endTime: b.endTime,
    durationMins: b.durationMins,
    blockType: b.blockType as 'task' | 'break' | 'buffer',
    isLocked: b.isLocked,
    isSplit: b.isSplit,
    splitIndex: b.splitIndex || undefined,
    status: b.status as 'scheduled' | 'in_progress' | 'completed' | 'skipped',
  }));
  
  const availabilityWindows: TimeWindow[] = settings.availabilityWindows.map((w) => ({
    start: parseTimeOnDay(w.start, targetDate),
    end: parseTimeOnDay(w.end, targetDate),
  }));
  
  const config: SchedulerConfig = {
    date: targetDate,
    availabilityWindows,
    mode: existingPlan.mode as 'gentle' | 'sprint',
    peakEnergyTime: settings.peakEnergyTime as 'morning' | 'afternoon' | 'evening',
    shortBreakMins: settings.shortBreakMins,
    longBreakMins: settings.longBreakMins,
    workBlockMaxMins: settings.workBlockMaxMins,
    bufferMins:
      existingPlan.mode === 'gentle'
        ? settings.gentleBufferMins
        : settings.sprintBufferMins,
    contextSwitchPenalty: settings.contextSwitchPenalty,
  };
  
  // Replan
  const result = replanSchedule(tasks, config, existingBlocks, now);
  
  // Delete non-locked blocks and recreate
  await prisma.planBlock.deleteMany({
    where: {
      dayPlanId: existingPlan.id,
      isLocked: false,
      status: { notIn: ['completed', 'in_progress'] },
    },
  });
  
  // Create new blocks
  for (const block of result.schedule.blocks) {
    // Skip blocks that already exist (locked)
    const exists = await prisma.planBlock.findUnique({
      where: { id: block.id },
    });
    if (exists) continue;
    
    const reasons = result.explanations.get(block.id);
    
    await prisma.planBlock.create({
      data: {
        dayPlanId: existingPlan.id,
        taskId: block.taskId,
        startTime: block.startTime,
        endTime: block.endTime,
        durationMins: block.durationMins,
        blockType: block.blockType,
        status: block.status,
        isLocked: block.isLocked,
        isSplit: block.isSplit,
        splitIndex: block.splitIndex,
        placementReasons: reasons ? JSON.stringify(reasons) : null,
      },
    });
  }
  
  revalidatePath('/plan');
  revalidatePath('/now');
  
  return getDayPlan(date);
}

export async function updateBlockStatus(
  blockId: string,
  status: 'scheduled' | 'in_progress' | 'completed' | 'skipped'
) {
  const block = await prisma.planBlock.update({
    where: { id: blockId },
    data: {
      status,
      isLocked: status === 'in_progress' || status === 'completed',
    },
    include: { dayPlan: true },
  });
  
  // Update task status if completed
  if (status === 'completed' && block.taskId) {
    // Check if all blocks for this task are completed
    const taskBlocks = await prisma.planBlock.findMany({
      where: {
        taskId: block.taskId,
        dayPlanId: block.dayPlanId,
      },
    });
    
    const allCompleted = taskBlocks.every((b) => b.status === 'completed');
    if (allCompleted) {
      await prisma.task.update({
        where: { id: block.taskId },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      });
    }
    
    // Update day plan stats
    const completedBlocks = await prisma.planBlock.findMany({
      where: {
        dayPlanId: block.dayPlanId,
        status: 'completed',
        blockType: 'task',
      },
    });
    
    await prisma.dayPlan.update({
      where: { id: block.dayPlanId },
      data: {
        totalCompleted: completedBlocks.reduce((sum, b) => sum + b.durationMins, 0),
      },
    });
  }
  
  revalidatePath('/plan');
  revalidatePath('/now');
  revalidatePath('/tasks');
  
  return block;
}

export async function toggleBlockLock(blockId: string) {
  const block = await prisma.planBlock.findUnique({
    where: { id: blockId },
  });
  
  if (!block) throw new Error('Block not found');
  
  const updated = await prisma.planBlock.update({
    where: { id: blockId },
    data: { isLocked: !block.isLocked },
  });
  
  revalidatePath('/plan');
  return updated;
}

export async function getCurrentBlock() {
  const now = new Date();
  const today = startOfDay(now);
  
  const plan = await prisma.dayPlan.findUnique({
    where: { date: today },
    include: {
      blocks: {
        include: { task: true },
        orderBy: { startTime: 'asc' },
      },
    },
  });
  
  if (!plan) return null;
  
  // Find current or next block
  const currentBlock = plan.blocks.find(
    (b) =>
      b.blockType === 'task' &&
      b.status !== 'completed' &&
      b.status !== 'skipped' &&
      new Date(b.startTime) <= now &&
      new Date(b.endTime) >= now
  );
  
  if (currentBlock) return currentBlock;
  
  // Find next upcoming block
  const nextBlock = plan.blocks.find(
    (b) =>
      b.blockType === 'task' &&
      b.status !== 'completed' &&
      b.status !== 'skipped' &&
      new Date(b.startTime) > now
  );
  
  return nextBlock || null;
}

export async function getNowSession() {
  let session = await prisma.nowSession.findUnique({
    where: { id: 'current' },
  });
  
  if (!session) {
    session = await prisma.nowSession.create({
      data: { id: 'current' },
    });
  }
  
  return session;
}

export async function startNowSession(blockId: string) {
  await prisma.nowSession.upsert({
    where: { id: 'current' },
    create: {
      id: 'current',
      currentBlockId: blockId,
      status: 'active',
      startedAt: new Date(),
    },
    update: {
      currentBlockId: blockId,
      status: 'active',
      startedAt: new Date(),
      pausedAt: null,
      totalPausedMins: 0,
    },
  });
  
  await updateBlockStatus(blockId, 'in_progress');
  
  revalidatePath('/now');
}

export async function pauseNowSession() {
  await prisma.nowSession.update({
    where: { id: 'current' },
    data: {
      status: 'paused',
      pausedAt: new Date(),
    },
  });
  
  revalidatePath('/now');
}

export async function resumeNowSession() {
  const session = await prisma.nowSession.findUnique({
    where: { id: 'current' },
  });
  
  if (session?.pausedAt) {
    const pausedMins = Math.floor(
      (Date.now() - new Date(session.pausedAt).getTime()) / 60000
    );
    
    await prisma.nowSession.update({
      where: { id: 'current' },
      data: {
        status: 'active',
        pausedAt: null,
        totalPausedMins: session.totalPausedMins + pausedMins,
      },
    });
  }
  
  revalidatePath('/now');
}

export async function completeNowSession() {
  const session = await prisma.nowSession.findUnique({
    where: { id: 'current' },
  });
  
  if (session?.currentBlockId) {
    await updateBlockStatus(session.currentBlockId, 'completed');
  }
  
  await prisma.nowSession.update({
    where: { id: 'current' },
    data: {
      status: 'idle',
      currentBlockId: null,
      startedAt: null,
      pausedAt: null,
      totalPausedMins: 0,
    },
  });
  
  revalidatePath('/now');
  revalidatePath('/plan');
}

export async function skipNowSession() {
  const session = await prisma.nowSession.findUnique({
    where: { id: 'current' },
  });
  
  if (session?.currentBlockId) {
    await updateBlockStatus(session.currentBlockId, 'skipped');
    
    // Get current block to find the day
    const block = await prisma.planBlock.findUnique({
      where: { id: session.currentBlockId },
      include: { dayPlan: true },
    });
    
    if (block) {
      // Trigger replan
      await replan(formatDate(block.dayPlan.date));
    }
  }
  
  await prisma.nowSession.update({
    where: { id: 'current' },
    data: {
      status: 'idle',
      currentBlockId: null,
      startedAt: null,
      pausedAt: null,
      totalPausedMins: 0,
    },
  });
  
  revalidatePath('/now');
  revalidatePath('/plan');
}

export async function getAnalytics(days: number = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  const plans = await prisma.dayPlan.findMany({
    where: {
      date: { gte: startOfDay(startDate) },
    },
    orderBy: { date: 'asc' },
  });
  
  return plans.map((p) => ({
    date: p.date,
    planned: p.totalPlanned,
    completed: p.totalCompleted,
    completionRate: p.totalPlanned > 0 ? (p.totalCompleted / p.totalPlanned) * 100 : 0,
  }));
}
