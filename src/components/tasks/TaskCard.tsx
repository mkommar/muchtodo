'use client';

import React from 'react';
import { Card, Badge, Button } from '@/components/ui';
import { formatDuration, getDeadlineDisplay } from '@/lib/utils/date';

interface Task {
  id: string;
  title: string;
  durationMins: number;
  deadline?: Date | null;
  energy: string;
  priority: number;
  category: string;
  aversion: number;
  status: string;
}

interface TaskCardProps {
  task: Task;
  onEdit: (id: string) => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({ task, onEdit, onComplete, onDelete }: TaskCardProps) {
  const energyVariant = {
    low: 'energy-low',
    med: 'energy-med',
    high: 'energy-high',
  }[task.energy] as 'energy-low' | 'energy-med' | 'energy-high';
  
  const priorityColors = [
    'text-slate-500',
    'text-blue-400',
    'text-amber-400',
    'text-orange-400',
    'text-rose-400',
  ];
  
  const aversionEmojis = ['😊', '🙂', '😐', '😬', '😰'];
  
  const isCompleted = task.status === 'completed';
  
  return (
    <Card
      variant="interactive"
      onClick={() => onEdit(task.id)}
      className={isCompleted ? 'opacity-60' : ''}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onComplete(task.id);
          }}
          className={`
            flex-shrink-0 w-7 h-7 mt-0.5 rounded-full border-2 
            flex items-center justify-center
            transition-all duration-200
            ${
              isCompleted
                ? 'bg-emerald-500 border-emerald-500'
                : 'border-slate-600 hover:border-amber-400'
            }
          `}
        >
          {isCompleted && (
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <h3
            className={`
              text-base font-medium
              ${isCompleted ? 'text-slate-500 line-through' : 'text-slate-100'}
            `}
          >
            {task.title}
          </h3>
          
          {/* Meta row */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {/* Duration */}
            <span className="text-sm text-slate-400">
              {formatDuration(task.durationMins)}
            </span>
            
            {/* Energy */}
            <Badge variant={energyVariant} size="sm">
              {task.energy}
            </Badge>
            
            {/* Category */}
            <Badge variant="default" size="sm">
              {task.category}
            </Badge>
            
            {/* Priority stars */}
            <span className={`text-sm ${priorityColors[task.priority - 1]}`}>
              {'★'.repeat(task.priority)}
            </span>
            
            {/* Aversion */}
            {task.aversion > 1 && (
              <span className="text-sm">{aversionEmojis[task.aversion - 1]}</span>
            )}
          </div>
          
          {/* Deadline */}
          {task.deadline && (
            <div className="mt-2">
              <span
                className={`
                  text-sm font-medium
                  ${
                    new Date(task.deadline) < new Date()
                      ? 'text-rose-400'
                      : 'text-amber-400'
                  }
                `}
              >
                ⏰ {getDeadlineDisplay(new Date(task.deadline))}
              </span>
            </div>
          )}
        </div>
        
        {/* Delete button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task.id);
          }}
          className="p-2 rounded-lg hover:bg-slate-700 transition-colors"
        >
          <svg className="w-5 h-5 text-slate-500 hover:text-rose-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>
    </Card>
  );
}
