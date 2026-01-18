'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db/client';
import { CreateTaskSchema, UpdateTaskSchema } from '@/lib/schemas';
import type { CreateTaskInput, UpdateTaskInput } from '@/lib/schemas';

export async function getTasks(status?: string) {
  const where = status ? { status } : { status: { not: 'archived' } };
  return prisma.task.findMany({
    where,
    orderBy: [
      { priority: 'desc' },
      { deadline: 'asc' },
      { createdAt: 'desc' },
    ],
    include: {
      subtasks: {
        orderBy: { order: 'asc' },
      },
    },
  });
}

export async function getTask(id: string) {
  return prisma.task.findUnique({
    where: { id },
    include: {
      subtasks: {
        orderBy: { order: 'asc' },
      },
    },
  });
}

export async function createTask(input: CreateTaskInput) {
  const validated = CreateTaskSchema.parse(input);
  
  const task = await prisma.task.create({
    data: {
      title: validated.title,
      description: validated.description || null,
      durationMins: validated.durationMins,
      deadline: validated.deadline ? new Date(validated.deadline) : null,
      earliestStart: validated.earliestStart ? new Date(validated.earliestStart) : null,
      energy: validated.energy,
      priority: validated.priority,
      category: validated.category,
      aversion: validated.aversion,
      canSplit: validated.canSplit,
      minChunkMins: validated.minChunkMins,
      isRecurring: validated.isRecurring,
      recurrenceRule: validated.recurrenceRule || null,
    },
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
  
  return task;
}

export async function quickCreateTask(title: string) {
  const task = await prisma.task.create({
    data: {
      title,
      durationMins: 30,
      energy: 'med',
      priority: 3,
      category: 'general',
      aversion: 1,
    },
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
  
  return task;
}

export async function updateTask(input: UpdateTaskInput) {
  const validated = UpdateTaskSchema.parse(input);
  const { id, ...data } = validated;
  
  // Convert date strings to Date objects
  const updateData: Record<string, unknown> = { ...data };
  if (data.deadline !== undefined) {
    updateData.deadline = data.deadline ? new Date(data.deadline) : null;
  }
  if (data.earliestStart !== undefined) {
    updateData.earliestStart = data.earliestStart ? new Date(data.earliestStart) : null;
  }
  
  const task = await prisma.task.update({
    where: { id },
    data: updateData,
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
  
  return task;
}

export async function completeTask(id: string) {
  const task = await prisma.task.update({
    where: { id },
    data: {
      status: 'completed',
      completedAt: new Date(),
    },
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
  revalidatePath('/now');
  
  return task;
}

export async function uncompleteTask(id: string) {
  const task = await prisma.task.update({
    where: { id },
    data: {
      status: 'pending',
      completedAt: null,
    },
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
  
  return task;
}

export async function deleteTask(id: string) {
  await prisma.task.delete({
    where: { id },
  });
  
  revalidatePath('/tasks');
  revalidatePath('/plan');
}

export async function archiveTask(id: string) {
  const task = await prisma.task.update({
    where: { id },
    data: { status: 'archived' },
  });
  
  revalidatePath('/tasks');
  return task;
}

// Subtask operations
export async function createSubtask(taskId: string, title: string, durationMins: number) {
  const count = await prisma.subtask.count({ where: { taskId } });
  
  const subtask = await prisma.subtask.create({
    data: {
      taskId,
      title,
      durationMins,
      order: count,
    },
  });
  
  revalidatePath('/tasks');
  return subtask;
}

export async function completeSubtask(id: string) {
  const subtask = await prisma.subtask.update({
    where: { id },
    data: { completed: true },
  });
  
  revalidatePath('/tasks');
  return subtask;
}

export async function deleteSubtask(id: string) {
  await prisma.subtask.delete({
    where: { id },
  });
  
  revalidatePath('/tasks');
}
