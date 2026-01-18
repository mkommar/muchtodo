'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskForm } from '@/components/tasks/TaskForm';
import { QuickCapture } from '@/components/tasks/QuickCapture';
import { Button, Badge } from '@/components/ui';
import {
  getTasks,
  quickCreateTask,
  createTask,
  updateTask,
  completeTask,
  uncompleteTask,
  deleteTask,
} from '@/lib/actions/tasks';

interface Task {
  id: string;
  title: string;
  description: string | null;
  durationMins: number;
  deadline: Date | null;
  earliestStart: Date | null;
  energy: string;
  priority: number;
  category: string;
  aversion: number;
  canSplit: boolean;
  minChunkMins: number;
  isRecurring: boolean;
  recurrenceRule: string | null;
  status: string;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

type FilterType = 'all' | 'pending' | 'completed';

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<FilterType>('pending');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isPending, startTransition] = useTransition();
  
  // Load tasks
  const loadTasks = () => {
    startTransition(async () => {
      const status = filter === 'all' ? undefined : filter;
      const data = await getTasks(status);
      setTasks(data);
    });
  };
  
  useEffect(() => {
    loadTasks();
  }, [filter]);
  
  const handleQuickAdd = async (title: string) => {
    await quickCreateTask(title);
    loadTasks();
  };
  
  const handleCreateTask = async (data: {
    title: string;
    description: string;
    durationMins: number;
    deadline: string;
    earliestStart: string;
    energy: 'low' | 'med' | 'high';
    priority: number;
    category: string;
    aversion: number;
    canSplit: boolean;
    minChunkMins: number;
    isRecurring: boolean;
    recurrenceRule: string;
  }) => {
    await createTask({
      ...data,
      deadline: data.deadline || null,
      earliestStart: data.earliestStart || null,
      recurrenceRule: data.recurrenceRule || null,
    });
    loadTasks();
  };
  
  const handleUpdateTask = async (data: {
    id?: string;
    title: string;
    description: string;
    durationMins: number;
    deadline: string;
    earliestStart: string;
    energy: 'low' | 'med' | 'high';
    priority: number;
    category: string;
    aversion: number;
    canSplit: boolean;
    minChunkMins: number;
    isRecurring: boolean;
    recurrenceRule: string;
  }) => {
    if (!data.id) return;
    await updateTask({
      id: data.id,
      ...data,
      deadline: data.deadline || null,
      earliestStart: data.earliestStart || null,
      recurrenceRule: data.recurrenceRule || null,
    });
    loadTasks();
  };
  
  const handleComplete = async (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task?.status === 'completed') {
      await uncompleteTask(id);
    } else {
      await completeTask(id);
    }
    loadTasks();
  };
  
  const handleDelete = async (id: string) => {
    if (confirm('Delete this task?')) {
      await deleteTask(id);
      loadTasks();
    }
  };
  
  const handleEdit = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) {
      setEditingTask(task);
      setIsFormOpen(true);
    }
  };
  
  const pendingCount = tasks.filter((t) => t.status === 'pending').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  
  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader
        title="Tasks"
        subtitle={`${pendingCount} pending`}
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setIsFormOpen(true);
            }}
            icon={
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            }
          >
            New
          </Button>
        }
      />
      
      {/* Filters */}
      <div className="sticky top-[73px] z-20 bg-slate-950/90 backdrop-blur-lg border-b border-slate-800/50">
        <div className="flex gap-2 px-4 py-3 max-w-lg mx-auto overflow-x-auto">
          {(['pending', 'completed', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`
                px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap
                transition-all duration-200
                ${
                  filter === f
                    ? 'bg-amber-500/20 text-amber-400 border-2 border-amber-500/50'
                    : 'bg-slate-800/50 text-slate-400 border-2 border-transparent hover:bg-slate-800'
                }
              `}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'pending' && pendingCount > 0 && (
                <span className="ml-2 text-xs bg-amber-500/30 px-1.5 py-0.5 rounded">
                  {pendingCount}
                </span>
              )}
              {f === 'completed' && completedCount > 0 && (
                <span className="ml-2 text-xs bg-emerald-500/30 px-1.5 py-0.5 rounded">
                  {completedCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      
      {/* Task list */}
      <div className="flex-1 px-4 py-4 max-w-lg mx-auto w-full pb-36">
        {isPending ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="text-6xl mb-4">📝</span>
            <h3 className="text-lg font-semibold text-slate-300 mb-2">
              {filter === 'completed' ? 'No completed tasks yet' : 'No tasks yet'}
            </h3>
            <p className="text-sm text-slate-500 mb-6">
              {filter === 'completed'
                ? 'Complete some tasks to see them here'
                : 'Add your first task to get started'}
            </p>
            {filter !== 'completed' && (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingTask(null);
                  setIsFormOpen(true);
                }}
              >
                Add Task
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={{
                  ...task,
                  deadline: task.deadline,
                }}
                onEdit={handleEdit}
                onComplete={handleComplete}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
      
      {/* Quick capture */}
      <QuickCapture onSubmit={handleQuickAdd} />
      
      {/* Task form modal */}
      <TaskForm
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={editingTask ? handleUpdateTask : handleCreateTask}
        initialData={
          editingTask
            ? {
                id: editingTask.id,
                title: editingTask.title,
                description: editingTask.description || '',
                durationMins: editingTask.durationMins,
                deadline: editingTask.deadline
                  ? new Date(editingTask.deadline).toISOString().slice(0, 16)
                  : '',
                earliestStart: editingTask.earliestStart
                  ? new Date(editingTask.earliestStart).toISOString().slice(0, 16)
                  : '',
                energy: editingTask.energy as 'low' | 'med' | 'high',
                priority: editingTask.priority,
                category: editingTask.category,
                aversion: editingTask.aversion,
                canSplit: editingTask.canSplit,
                minChunkMins: editingTask.minChunkMins,
                isRecurring: editingTask.isRecurring,
                recurrenceRule: editingTask.recurrenceRule || '',
              }
            : undefined
        }
        isEditing={!!editingTask}
      />
    </div>
  );
}
