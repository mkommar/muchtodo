'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PlanTimeline } from '@/components/plan/PlanTimeline';
import { Button, Card, Badge, Modal, Select } from '@/components/ui';
import {
  getDayPlan,
  generatePlan,
  toggleBlockLock,
  getAnalytics,
} from '@/lib/actions/plan';
import { formatDate, formatDuration } from '@/lib/utils/date';
import { generateICS, downloadICS } from '@/lib/utils/ics';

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
    id: string;
    title: string;
    category: string;
    energy: string;
    priority: number;
  } | null;
  placementReasons?: string | null;
}

interface DayPlan {
  id: string;
  date: Date;
  mode: string;
  totalPlanned: number;
  totalCompleted: number;
  status: string;
  blocks: Block[];
}

export default function PlanPage() {
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const [plan, setPlan] = useState<DayPlan | null>(null);
  const [mode, setMode] = useState<'gentle' | 'sprint'>('gentle');
  const [showModeModal, setShowModeModal] = useState(false);
  const [showReasons, setShowReasons] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [analytics, setAnalytics] = useState<
    { date: Date; planned: number; completed: number; completionRate: number }[]
  >([]);
  
  // Load plan
  const loadPlan = () => {
    startTransition(async () => {
      const data = await getDayPlan(selectedDate);
      setPlan(data as DayPlan | null);
      if (data) {
        setMode(data.mode as 'gentle' | 'sprint');
      }
    });
  };
  
  // Load analytics
  const loadAnalytics = async () => {
    const data = await getAnalytics(7);
    setAnalytics(data);
  };
  
  useEffect(() => {
    loadPlan();
    loadAnalytics();
  }, [selectedDate]);
  
  const handleGeneratePlan = async () => {
    startTransition(async () => {
      await generatePlan(selectedDate, mode);
      loadPlan();
    });
    setShowModeModal(false);
  };
  
  const handleLockToggle = async (blockId: string) => {
    await toggleBlockLock(blockId);
    loadPlan();
  };
  
  const handleExportICS = async () => {
    if (!plan) return;
    
    const calendarBlocks = plan.blocks
      .filter((b) => b.blockType === 'task' && b.task)
      .map((b) => ({
        id: b.id,
        title: b.task!.title,
        startTime: new Date(b.startTime),
        endTime: new Date(b.endTime),
        category: b.task!.category,
      }));
    
    try {
      const icsContent = await generateICS(calendarBlocks);
      downloadICS(icsContent, `muchtodo-${selectedDate}.ics`);
    } catch (error) {
      console.error('Failed to generate ICS:', error);
    }
  };
  
  // Format blocks with parsed reasons
  const formattedBlocks = plan?.blocks.map((b) => ({
    ...b,
    startTime: new Date(b.startTime),
    endTime: new Date(b.endTime),
    task: b.task
      ? {
          title: b.task.title,
          category: b.task.category,
          energy: b.task.energy,
          priority: b.task.priority,
        }
      : undefined,
    placementReasons: b.placementReasons
      ? JSON.parse(b.placementReasons)
      : undefined,
  }));
  
  const completionPercent = plan
    ? plan.totalPlanned > 0
      ? Math.round((plan.totalCompleted / plan.totalPlanned) * 100)
      : 0
    : 0;
  
  // Date navigation
  const goToDate = (offset: number) => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() + offset);
    setSelectedDate(formatDate(date));
  };
  
  const isToday = selectedDate === formatDate(new Date());
  
  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader
        title="Plan"
        subtitle={isToday ? 'Today' : selectedDate}
        action={
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowReasons(!showReasons)}
            >
              {showReasons ? '🔍' : '👁️'}
            </Button>
            {plan && (
              <Button variant="ghost" size="sm" onClick={handleExportICS}>
                📤
              </Button>
            )}
          </div>
        }
      />
      
      {/* Date selector */}
      <div className="sticky top-[73px] z-20 bg-slate-950/90 backdrop-blur-lg border-b border-slate-800/50">
        <div className="flex items-center justify-between px-4 py-3 max-w-lg mx-auto">
          <button
            onClick={() => goToDate(-1)}
            className="p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          <div className="text-center">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-slate-100 text-center focus:outline-none"
            />
          </div>
          
          <button
            onClick={() => goToDate(1)}
            className="p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
      
      {/* Content */}
      <div className="flex-1 px-4 py-4 max-w-lg mx-auto w-full pb-24">
        {isPending ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full" />
          </div>
        ) : !plan ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="text-6xl mb-4">🗓️</span>
            <h3 className="text-lg font-semibold text-slate-300 mb-2">
              No plan for this day
            </h3>
            <p className="text-sm text-slate-500 mb-6">
              Generate a plan to schedule your tasks
            </p>
            <Button variant="primary" onClick={() => setShowModeModal(true)}>
              Generate Plan
            </Button>
          </div>
        ) : (
          <>
            {/* Stats card */}
            <Card className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <Badge variant={plan.mode === 'gentle' ? 'success' : 'warning'}>
                    {plan.mode === 'gentle' ? '🌿 Gentle Day' : '⚡ Sprint Day'}
                  </Badge>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold text-amber-400">
                    {completionPercent}%
                  </span>
                  <span className="text-slate-500 text-sm ml-1">done</span>
                </div>
              </div>
              
              {/* Progress bar */}
              <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
              
              <div className="flex justify-between mt-2 text-sm text-slate-400">
                <span>{formatDuration(plan.totalCompleted)} completed</span>
                <span>{formatDuration(plan.totalPlanned)} planned</span>
              </div>
            </Card>
            
            {/* Timeline */}
            <PlanTimeline
              blocks={formattedBlocks || []}
              onLockToggle={handleLockToggle}
              showReasons={showReasons}
            />
            
            {/* Regenerate button */}
            <div className="mt-6">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setShowModeModal(true)}
              >
                🔄 Regenerate Plan
              </Button>
            </div>
          </>
        )}
        
        {/* Analytics preview */}
        {analytics.length > 0 && (
          <Card className="mt-6">
            <h3 className="text-sm font-medium text-slate-400 mb-3">Last 7 days</h3>
            <div className="flex items-end gap-1 h-16">
              {analytics.map((day, i) => (
                <div
                  key={i}
                  className="flex-1 flex flex-col items-center"
                >
                  <div
                    className="w-full bg-gradient-to-t from-amber-500 to-orange-400 rounded-t"
                    style={{
                      height: `${Math.max(4, day.completionRate * 0.6)}px`,
                    }}
                  />
                  <span className="text-[10px] text-slate-500 mt-1">
                    {new Date(day.date).toLocaleDateString('en', { weekday: 'narrow' })}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
      
      {/* Mode selection modal */}
      <Modal
        isOpen={showModeModal}
        onClose={() => setShowModeModal(false)}
        title="Choose Plan Mode"
        size="sm"
      >
        <div className="space-y-4">
          <button
            onClick={() => setMode('gentle')}
            className={`
              w-full p-4 rounded-2xl text-left transition-all duration-200
              ${
                mode === 'gentle'
                  ? 'bg-emerald-500/20 border-2 border-emerald-500/50'
                  : 'bg-slate-800 border-2 border-transparent hover:border-slate-700'
              }
            `}
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">🌿</span>
              <div>
                <h4 className="font-semibold text-slate-100">Gentle Day</h4>
                <p className="text-sm text-slate-400">
                  More breaks, fewer context switches, wider buffers
                </p>
              </div>
            </div>
          </button>
          
          <button
            onClick={() => setMode('sprint')}
            className={`
              w-full p-4 rounded-2xl text-left transition-all duration-200
              ${
                mode === 'sprint'
                  ? 'bg-amber-500/20 border-2 border-amber-500/50'
                  : 'bg-slate-800 border-2 border-transparent hover:border-slate-700'
              }
            `}
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">⚡</span>
              <div>
                <h4 className="font-semibold text-slate-100">Sprint Day</h4>
                <p className="text-sm text-slate-400">
                  Tighter packing, maximize productivity
                </p>
              </div>
            </div>
          </button>
          
          <Button
            variant="primary"
            fullWidth
            onClick={handleGeneratePlan}
            loading={isPending}
          >
            Generate {mode === 'gentle' ? 'Gentle' : 'Sprint'} Plan
          </Button>
        </div>
      </Modal>
    </div>
  );
}
