'use client';

import React, { useState, useEffect } from 'react';
import { Button, Card, Badge } from '@/components/ui';
import { formatDuration, formatTime } from '@/lib/utils/date';

interface CurrentTask {
  id: string;
  blockId: string;
  title: string;
  category: string;
  energy: string;
  priority: number;
  durationMins: number;
  startTime: Date;
  endTime: Date;
  isSplit: boolean;
  splitIndex?: number;
}

interface NowCardProps {
  task: CurrentTask | null;
  status: 'idle' | 'active' | 'paused';
  elapsedMins: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

export function NowCard({
  task,
  status,
  elapsedMins,
  onStart,
  onPause,
  onResume,
  onComplete,
  onSkip,
}: NowCardProps) {
  const [displayTime, setDisplayTime] = useState('00:00');
  
  // Timer display
  useEffect(() => {
    if (status !== 'active') return;
    
    const interval = setInterval(() => {
      const totalSeconds = elapsedMins * 60 + Math.floor((Date.now() % 60000) / 1000);
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      setDisplayTime(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [status, elapsedMins]);
  
  if (!task) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6">
        <div className="w-32 h-32 rounded-full bg-slate-800 flex items-center justify-center mb-6">
          <span className="text-6xl">🎉</span>
        </div>
        <h2 className="text-2xl font-bold text-slate-100 mb-2">
          All done!
        </h2>
        <p className="text-slate-400 mb-6">
          No tasks scheduled right now. Enjoy your break!
        </p>
        <Button variant="secondary" size="lg">
          View Plan
        </Button>
      </div>
    );
  }
  
  const progressPercent = Math.min(100, (elapsedMins / task.durationMins) * 100);
  const remainingMins = Math.max(0, task.durationMins - elapsedMins);
  
  return (
    <div className="flex flex-col items-center px-4 py-6">
      {/* Current task card */}
      <Card
        variant="highlighted"
        className="w-full max-w-md mb-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <Badge variant="warning">
            {status === 'active' ? '🔥 In Progress' : status === 'paused' ? '⏸ Paused' : 'Ready'}
          </Badge>
          <span className="text-sm text-slate-400">
            {formatTime(new Date(task.startTime))} - {formatTime(new Date(task.endTime))}
          </span>
        </div>
        
        {/* Task title */}
        <h2 className="text-2xl font-bold text-slate-100 mb-2">
          {task.title}
        </h2>
        
        {/* Meta */}
        <div className="flex items-center gap-3 mb-6">
          <Badge variant="default">{task.category}</Badge>
          <span className="text-slate-400">
            {formatDuration(task.durationMins)}
          </span>
          {task.isSplit && task.splitIndex !== undefined && (
            <Badge variant="info" size="sm">
              Part {task.splitIndex + 1}
            </Badge>
          )}
        </div>
        
        {/* Progress ring */}
        <div className="flex flex-col items-center py-8">
          <div className="relative w-48 h-48">
            {/* Background circle */}
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="rgb(51 65 85)"
                strokeWidth="8"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="url(#progressGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${progressPercent * 2.83} 283`}
                className="transition-all duration-500"
              />
              <defs>
                <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#f97316" />
                </linearGradient>
              </defs>
            </svg>
            
            {/* Center content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold text-slate-100 font-mono">
                {status === 'active' ? displayTime : formatDuration(remainingMins)}
              </span>
              <span className="text-sm text-slate-400 mt-1">
                {status === 'active' ? 'elapsed' : 'remaining'}
              </span>
            </div>
          </div>
        </div>
      </Card>
      
      {/* Action buttons */}
      <div className="w-full max-w-md space-y-3">
        {status === 'idle' && (
          <Button
            variant="primary"
            size="xl"
            fullWidth
            onClick={onStart}
            icon={
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            }
          >
            Start Task
          </Button>
        )}
        
        {status === 'active' && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={onPause}
              icon={
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                </svg>
              }
            >
              Pause
            </Button>
            <Button
              variant="success"
              size="lg"
              fullWidth
              onClick={onComplete}
              icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              }
            >
              Done
            </Button>
          </div>
        )}
        
        {status === 'paused' && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={onResume}
              icon={
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              }
            >
              Resume
            </Button>
            <Button
              variant="success"
              size="lg"
              fullWidth
              onClick={onComplete}
              icon={
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              }
            >
              Done
            </Button>
          </div>
        )}
        
        {/* Skip button - always visible when there's a task */}
        <Button
          variant="ghost"
          size="lg"
          fullWidth
          onClick={onSkip}
          className="text-slate-400 hover:text-rose-400"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          }
        >
          Skip & Reschedule
        </Button>
      </div>
    </div>
  );
}
