'use client';

import React from 'react';
import { PlanBlock } from './PlanBlock';
import { formatTime } from '@/lib/utils/date';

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

interface PlanTimelineProps {
  blocks: Block[];
  onBlockClick?: (block: Block) => void;
  onLockToggle?: (blockId: string) => void;
  showReasons?: boolean;
}

export function PlanTimeline({
  blocks,
  onBlockClick,
  onLockToggle,
  showReasons = false,
}: PlanTimelineProps) {
  // Sort blocks by start time
  const sortedBlocks = [...blocks].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );
  
  // Find current time position
  const now = new Date();
  const currentBlockIndex = sortedBlocks.findIndex(
    (b) => new Date(b.startTime) <= now && new Date(b.endTime) >= now
  );
  
  if (sortedBlocks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <span className="text-6xl mb-4">📅</span>
        <h3 className="text-lg font-semibold text-slate-300 mb-2">
          No plan yet
        </h3>
        <p className="text-sm text-slate-500">
          Generate a plan to see your scheduled blocks
        </p>
      </div>
    );
  }
  
  return (
    <div className="relative">
      {/* Time axis line */}
      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-slate-800" />
      
      {/* Blocks */}
      <div className="space-y-3 pl-10">
        {sortedBlocks.map((block, index) => {
          const startTime = new Date(block.startTime);
          const isPast = startTime < now && index !== currentBlockIndex;
          const isCurrent = index === currentBlockIndex;
          
          return (
            <div key={block.id} className="relative">
              {/* Time marker */}
              <div
                className={`
                  absolute -left-10 top-3 w-8 text-right text-xs font-medium
                  ${isCurrent ? 'text-amber-400' : isPast ? 'text-slate-600' : 'text-slate-400'}
                `}
              >
                {formatTime(startTime)}
              </div>
              
              {/* Dot on timeline */}
              <div
                className={`
                  absolute -left-[26px] top-4 w-3 h-3 rounded-full border-2
                  ${
                    isCurrent
                      ? 'bg-amber-500 border-amber-400'
                      : block.status === 'completed'
                      ? 'bg-emerald-500 border-emerald-400'
                      : isPast
                      ? 'bg-slate-700 border-slate-600'
                      : 'bg-slate-800 border-slate-600'
                  }
                `}
              />
              
              <PlanBlock
                block={block}
                onBlockClick={onBlockClick}
                onLockToggle={onLockToggle}
                showReasons={showReasons}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
