'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Card,
  Button,
  Input,
  Select,
  Toggle,
  Slider,
  Accordion,
} from '@/components/ui';
import { getSettings, updateSettings, getAnalytics } from '@/lib/actions/plan';
import { formatDuration } from '@/lib/utils/date';

interface AvailabilityWindow {
  start: string;
  end: string;
}

interface Settings {
  availabilityWindows: AvailabilityWindow[];
  peakEnergyTime: string;
  shortBreakMins: number;
  longBreakMins: number;
  workBlockMaxMins: number;
  defaultMode: string;
  gentleBufferMins: number;
  sprintBufferMins: number;
  contextSwitchPenalty: number;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [analytics, setAnalytics] = useState<{
    totalPlanned: number;
    totalCompleted: number;
    avgCompletion: number;
  }>({ totalPlanned: 0, totalCompleted: 0, avgCompletion: 0 });
  
  // Load settings
  useEffect(() => {
    startTransition(async () => {
      const data = await getSettings();
      setSettings(data);
      
      // Load analytics
      const analyticsData = await getAnalytics(30);
      const totals = analyticsData.reduce(
        (acc, d) => ({
          totalPlanned: acc.totalPlanned + d.planned,
          totalCompleted: acc.totalCompleted + d.completed,
        }),
        { totalPlanned: 0, totalCompleted: 0 }
      );
      setAnalytics({
        ...totals,
        avgCompletion:
          totals.totalPlanned > 0
            ? Math.round((totals.totalCompleted / totals.totalPlanned) * 100)
            : 0,
      });
    });
  }, []);
  
  const handleSave = async () => {
    if (!settings) return;
    
    startTransition(async () => {
      await updateSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };
  
  const updateSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : null));
  };
  
  const addAvailabilityWindow = () => {
    if (!settings) return;
    updateSetting('availabilityWindows', [
      ...settings.availabilityWindows,
      { start: '09:00', end: '12:00' },
    ]);
  };
  
  const removeAvailabilityWindow = (index: number) => {
    if (!settings || settings.availabilityWindows.length <= 1) return;
    const newWindows = settings.availabilityWindows.filter((_, i) => i !== index);
    updateSetting('availabilityWindows', newWindows);
  };
  
  const updateAvailabilityWindow = (
    index: number,
    field: 'start' | 'end',
    value: string
  ) => {
    if (!settings) return;
    const newWindows = [...settings.availabilityWindows];
    newWindows[index] = { ...newWindows[index], [field]: value };
    updateSetting('availabilityWindows', newWindows);
  };
  
  if (!settings) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full" />
      </div>
    );
  }
  
  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader title="Settings" />
      
      <div className="flex-1 px-4 py-4 max-w-lg mx-auto w-full pb-24 space-y-6">
        {/* Stats card */}
        <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/30">
          <h3 className="text-sm font-medium text-slate-400 mb-3">
            Last 30 days
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <span className="text-2xl font-bold text-amber-400">
                {formatDuration(analytics.totalPlanned)}
              </span>
              <p className="text-xs text-slate-500 mt-1">Planned</p>
            </div>
            <div className="text-center">
              <span className="text-2xl font-bold text-emerald-400">
                {formatDuration(analytics.totalCompleted)}
              </span>
              <p className="text-xs text-slate-500 mt-1">Completed</p>
            </div>
            <div className="text-center">
              <span className="text-2xl font-bold text-slate-100">
                {analytics.avgCompletion}%
              </span>
              <p className="text-xs text-slate-500 mt-1">Avg Rate</p>
            </div>
          </div>
        </Card>
        
        {/* Availability windows */}
        <Card>
          <h3 className="text-lg font-semibold text-slate-100 mb-4">
            ⏰ Availability
          </h3>
          <p className="text-sm text-slate-400 mb-4">
            When are you available to work?
          </p>
          
          <div className="space-y-3">
            {settings.availabilityWindows.map((window, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="time"
                  value={window.start}
                  onChange={(e) =>
                    updateAvailabilityWindow(index, 'start', e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="time"
                  value={window.end}
                  onChange={(e) =>
                    updateAvailabilityWindow(index, 'end', e.target.value)
                  }
                  className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-100"
                />
                {settings.availabilityWindows.length > 1 && (
                  <button
                    onClick={() => removeAvailabilityWindow(index)}
                    className="p-2 text-slate-500 hover:text-rose-400"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
            
            <Button
              variant="ghost"
              size="sm"
              onClick={addAvailabilityWindow}
              className="w-full"
            >
              + Add time window
            </Button>
          </div>
        </Card>
        
        {/* Energy settings */}
        <Card>
          <h3 className="text-lg font-semibold text-slate-100 mb-4">
            ⚡ Energy
          </h3>
          
          <Select
            label="When is your peak energy?"
            value={settings.peakEnergyTime}
            onChange={(e) => updateSetting('peakEnergyTime', e.target.value)}
            options={[
              { value: 'morning', label: '🌅 Morning (8am - 12pm)' },
              { value: 'afternoon', label: '☀️ Afternoon (1pm - 5pm)' },
              { value: 'evening', label: '🌙 Evening (6pm - 10pm)' },
            ]}
          />
        </Card>
        
        {/* Break settings */}
        <Card>
          <h3 className="text-lg font-semibold text-slate-100 mb-4">
            ☕ Breaks
          </h3>
          
          <div className="space-y-4">
            <Slider
              label="Short break duration"
              value={settings.shortBreakMins}
              onChange={(v) => updateSetting('shortBreakMins', v)}
              min={5}
              max={20}
              step={5}
              valueFormatter={(v) => `${v} min`}
            />
            
            <Slider
              label="Long break duration"
              value={settings.longBreakMins}
              onChange={(v) => updateSetting('longBreakMins', v)}
              min={15}
              max={60}
              step={5}
              valueFormatter={(v) => `${v} min`}
            />
            
            <Slider
              label="Work before break"
              value={settings.workBlockMaxMins}
              onChange={(v) => updateSetting('workBlockMaxMins', v)}
              min={30}
              max={90}
              step={15}
              valueFormatter={(v) => `${v} min`}
            />
          </div>
        </Card>
        
        {/* Mode defaults */}
        <Card>
          <h3 className="text-lg font-semibold text-slate-100 mb-4">
            🎯 Planning Mode
          </h3>
          
          <div className="space-y-4">
            <Select
              label="Default mode"
              value={settings.defaultMode}
              onChange={(e) => updateSetting('defaultMode', e.target.value)}
              options={[
                { value: 'gentle', label: '🌿 Gentle Day' },
                { value: 'sprint', label: '⚡ Sprint Day' },
              ]}
            />
            
            <Slider
              label="Gentle mode buffer"
              value={settings.gentleBufferMins}
              onChange={(v) => updateSetting('gentleBufferMins', v)}
              min={5}
              max={20}
              step={5}
              valueFormatter={(v) => `${v} min between tasks`}
            />
            
            <Slider
              label="Sprint mode buffer"
              value={settings.sprintBufferMins}
              onChange={(v) => updateSetting('sprintBufferMins', v)}
              min={0}
              max={10}
              step={5}
              valueFormatter={(v) => `${v} min between tasks`}
            />
          </div>
        </Card>
        
        {/* Advanced settings */}
        <Accordion title="🔧 Advanced Settings">
          <Card className="mt-3">
            <Slider
              label="Context switch penalty"
              value={settings.contextSwitchPenalty}
              onChange={(v) => updateSetting('contextSwitchPenalty', v)}
              min={0}
              max={3}
              step={0.5}
              valueFormatter={(v) =>
                v === 0 ? 'Off' : v === 1 ? 'Normal' : v < 2 ? 'High' : 'Very High'
              }
            />
            <p className="text-xs text-slate-500 mt-2">
              Higher values will try to group similar tasks together
            </p>
          </Card>
        </Accordion>
        
        {/* Save button */}
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleSave}
          loading={isPending}
        >
          {saved ? '✓ Saved!' : 'Save Settings'}
        </Button>
        
        {/* Version info */}
        <div className="text-center text-xs text-slate-600 pt-4">
          MuchTodo v1.0.0 • Built with 💛 for ADHD brains
        </div>
      </div>
    </div>
  );
}
