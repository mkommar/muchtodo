'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { NowCard } from '@/components/now/NowCard';
import { Card, Button, Badge } from '@/components/ui';
import {
  getCurrentBlock,
  getNowSession,
  startNowSession,
  pauseNowSession,
  resumeNowSession,
  completeNowSession,
  skipNowSession,
  getDayPlan,
} from '@/lib/actions/plan';
import { formatDate, formatDuration, formatTime } from '@/lib/utils/date';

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

interface UpcomingBlock {
  id: string;
  title: string;
  startTime: Date;
  durationMins: number;
  category: string;
}

export default function NowPage() {
  const router = useRouter();
  const [currentTask, setCurrentTask] = useState<CurrentTask | null>(null);
  const [status, setStatus] = useState<'idle' | 'active' | 'paused'>('idle');
  const [elapsedMins, setElapsedMins] = useState(0);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [upcomingBlocks, setUpcomingBlocks] = useState<UpcomingBlock[]>([]);
  const [isPending, startTransition] = useTransition();
  
  // Load current state
  const loadState = () => {
    startTransition(async () => {
      const [block, session, plan] = await Promise.all([
        getCurrentBlock(),
        getNowSession(),
        getDayPlan(formatDate(new Date())),
      ]);
      
      if (block && block.task) {
        setCurrentTask({
          id: block.task.id,
          blockId: block.id,
          title: block.task.title,
          category: block.task.category,
          energy: block.task.energy,
          priority: block.task.priority,
          durationMins: block.durationMins,
          startTime: new Date(block.startTime),
          endTime: new Date(block.endTime),
          isSplit: block.isSplit,
          splitIndex: block.splitIndex || undefined,
        });
        
        // Set status from session
        if (session && session.currentBlockId === block.id) {
          setStatus(session.status as 'idle' | 'active' | 'paused');
          if (session.startedAt) {
            setSessionStartTime(new Date(session.startedAt));
          }
        } else {
          setStatus('idle');
        }
      } else {
        setCurrentTask(null);
        setStatus('idle');
      }
      
      // Get upcoming blocks
      if (plan) {
        const now = new Date();
        const upcoming = plan.blocks
          .filter(
            (b) =>
              b.blockType === 'task' &&
              b.task &&
              b.status === 'scheduled' &&
              new Date(b.startTime) > now
          )
          .slice(0, 3)
          .map((b) => ({
            id: b.id,
            title: b.task!.title,
            startTime: new Date(b.startTime),
            durationMins: b.durationMins,
            category: b.task!.category,
          }));
        setUpcomingBlocks(upcoming);
      }
    });
  };
  
  useEffect(() => {
    loadState();
    
    // Refresh every minute
    const interval = setInterval(loadState, 60000);
    return () => clearInterval(interval);
  }, []);
  
  // Update elapsed time
  useEffect(() => {
    if (status !== 'active' || !sessionStartTime) return;
    
    const updateElapsed = () => {
      const now = new Date();
      const elapsed = Math.floor((now.getTime() - sessionStartTime.getTime()) / 60000);
      setElapsedMins(elapsed);
    };
    
    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    
    return () => clearInterval(interval);
  }, [status, sessionStartTime]);
  
  const handleStart = async () => {
    if (!currentTask) return;
    await startNowSession(currentTask.blockId);
    setStatus('active');
    setSessionStartTime(new Date());
    setElapsedMins(0);
  };
  
  const handlePause = async () => {
    await pauseNowSession();
    setStatus('paused');
  };
  
  const handleResume = async () => {
    await resumeNowSession();
    setStatus('active');
  };
  
  const handleComplete = async () => {
    await completeNowSession();
    loadState();
  };
  
  const handleSkip = async () => {
    if (confirm('Skip this task? It will be rescheduled.')) {
      await skipNowSession();
      loadState();
    }
  };
  
  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader
        title="Now"
        subtitle={status === 'active' ? 'In Focus' : 'Ready to work'}
        action={
          currentTask && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/plan')}
            >
              View Plan
            </Button>
          )
        }
      />
      
      {/* Main content */}
      <div className="flex-1 max-w-lg mx-auto w-full pb-24">
        {isPending ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full" />
          </div>
        ) : (
          <>
            <NowCard
              task={currentTask}
              status={status}
              elapsedMins={elapsedMins}
              onStart={handleStart}
              onPause={handlePause}
              onResume={handleResume}
              onComplete={handleComplete}
              onSkip={handleSkip}
            />
            
            {/* Upcoming tasks */}
            {upcomingBlocks.length > 0 && (
              <div className="px-4 mt-6">
                <h3 className="text-sm font-medium text-slate-400 mb-3">
                  Coming up
                </h3>
                <div className="space-y-2">
                  {upcomingBlocks.map((block) => (
                    <Card key={block.id} className="p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-medium text-slate-200 truncate">
                            {block.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-slate-500">
                              {formatTime(block.startTime)}
                            </span>
                            <Badge variant="default" size="sm">
                              {block.category}
                            </Badge>
                          </div>
                        </div>
                        <span className="text-sm text-slate-400">
                          {formatDuration(block.durationMins)}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            
            {/* Quick actions when no current task */}
            {!currentTask && (
              <div className="px-4 space-y-4">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={() => router.push('/plan')}
                >
                  📅 Generate Today's Plan
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={() => router.push('/tasks')}
                >
                  ➕ Add Tasks
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
