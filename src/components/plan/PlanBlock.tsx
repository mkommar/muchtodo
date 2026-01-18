'use client';

import React from 'react';
import { Badge } from '@/components/ui';
import { formatTime, formatDuration } from '@/lib/utils/date';

interface Block {
  id: string;
  taskId: string | null;
  startTime: Date;
  endTime: Date;
  durationMins: number;
  blockType: string;
  status: string;
  isLocked: boolean;
  isSplit: boolean;
  splitIndex?: number | null;
  task?: {
    title: string;
    category: string;
    energy: string;
    priority: number;
  };
  placementReasons?: { type: string; description: string }[];
}

interface PlanBlockProps {
  block: Block;
  onLockToggle?: (blockId: string) => void;
  onBlockClick?: (block: Block) => void;
  showReasons?: boolean;
}

export function PlanBlock({
  block,
  onLockToggle,
  onBlockClick,
  showReasons = false,
}: PlanBlockProps) {
  const isBreak = block.blockType === 'break';
  const isBuffer = block.blockType === 'buffer';
  const isCompleted = block.status === 'completed';
  const isSkipped = block.status === 'skipped';
  const isInProgress = block.status === 'in_progress';
  
  const startTime = new Date(block.startTime);
  const endTime = new Date(block.endTime);
  
  // Calculate height based on duration (1 min = 2px, with min height)
  const height = Math.max(60, block.durationMins * 2);
  
  if (isBreak || isBuffer) {
    return (
      <div
        className={`
          relative flex items-center justify-center
          rounded-xl border-2 border-dashed
          ${isBreak ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-700 bg-slate-800/30'}
        `}
        style={{ height: `${Math.max(40, height * 0.5)}px` }}
      >
        <span className="text-sm text-slate-500">
          {isBreak ? '☕ Break' : 'Buffer'} • {formatDuration(block.durationMins)}
        </span>
      </div>
    );
  }
  
  const statusColors: Record<string, string> = {
    scheduled: 'border-slate-600 bg-slate-800/80',
    in_progress: 'border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30',
    completed: 'border-emerald-500/50 bg-emerald-500/10',
    skipped: 'border-slate-700 bg-slate-800/40 opacity-60',
  };
  
  const energyIcons: Record<string, string> = {
    low: '🌙',
    med: '☀️',
    high: '⚡',
  };
  
  return (
    <div
      className={`
        relative rounded-2xl border-2 p-3 cursor-pointer
        transition-all duration-200 hover:scale-[1.01]
        ${statusColors[block.status] || statusColors.scheduled}
        ${isCompleted || isSkipped ? 'opacity-70' : ''}
      `}
      style={{ minHeight: `${height}px` }}
      onClick={() => onBlockClick?.(block)}
    >
      {/* Time indicator */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-slate-400">
          {formatTime(startTime)} - {formatTime(endTime)}
        </span>
        <div className="flex items-center gap-2">
          {block.isSplit && block.splitIndex != null && (
            <Badge variant="info" size="sm">
              Part {block.splitIndex + 1}
            </Badge>
          )}
          {block.isLocked && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onLockToggle?.(block.id);
              }}
              className="p-1"
            >
              🔒
            </button>
          )}
          {isInProgress && (
            <span className="flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
            </span>
          )}
        </div>
      </div>
      
      {/* Task title */}
      <h4
        className={`
          text-base font-semibold mb-2
          ${isCompleted ? 'line-through text-slate-500' : 'text-slate-100'}
        `}
      >
        {block.task?.title || 'Unknown Task'}
      </h4>
      
      {/* Task meta */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-slate-400">
          {formatDuration(block.durationMins)}
        </span>
        {block.task && (
          <>
            <span>{energyIcons[block.task.energy as keyof typeof energyIcons]}</span>
            <Badge variant="default" size="sm">
              {block.task.category}
            </Badge>
            <span className="text-amber-400 text-sm">
              {'★'.repeat(block.task.priority)}
            </span>
          </>
        )}
      </div>
      
      {/* Placement reasons */}
      {showReasons && block.placementReasons && block.placementReasons.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-700">
          <p className="text-xs text-slate-500 mb-1">Why here:</p>
          <ul className="space-y-0.5">
            {block.placementReasons.map((reason, i) => (
              <li key={i} className="text-xs text-slate-400">
                • {reason.description}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Status indicator */}
      {isCompleted && (
        <div className="absolute top-3 right-3">
          <span className="text-xl">✅</span>
        </div>
      )}
      {isSkipped && (
        <div className="absolute top-3 right-3">
          <span className="text-xl">⏭️</span>
        </div>
      )}
    </div>
  );
}
