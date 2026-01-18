'use client';

import React, { useState, useEffect } from 'react';
import {
  Button,
  Input,
  TextArea,
  Select,
  Toggle,
  Slider,
  Accordion,
  Modal,
} from '@/components/ui';
import { suggestSubtasks, shouldSuggestSubtasks } from '@/lib/utils/subtasks';

interface TaskFormData {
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
}

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: TaskFormData) => Promise<void>;
  initialData?: Partial<TaskFormData>;
  isEditing?: boolean;
}

const defaultData: TaskFormData = {
  title: '',
  description: '',
  durationMins: 30,
  deadline: '',
  earliestStart: '',
  energy: 'med',
  priority: 3,
  category: 'general',
  aversion: 1,
  canSplit: false,
  minChunkMins: 15,
  isRecurring: false,
  recurrenceRule: '',
};

const categories = [
  { value: 'general', label: '📋 General' },
  { value: 'work', label: '💼 Work' },
  { value: 'personal', label: '🏠 Personal' },
  { value: 'health', label: '🏃 Health' },
  { value: 'learning', label: '📚 Learning' },
  { value: 'creative', label: '🎨 Creative' },
  { value: 'admin', label: '📄 Admin' },
  { value: 'social', label: '👥 Social' },
];

const energyOptions = [
  { value: 'low', label: '🌙 Low energy' },
  { value: 'med', label: '☀️ Medium energy' },
  { value: 'high', label: '⚡ High energy' },
];

const recurrenceOptions = [
  { value: '', label: 'None' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly:mon,tue,wed,thu,fri', label: 'Weekdays' },
  { value: 'weekly:mon', label: 'Every Monday' },
  { value: 'weekly:wed', label: 'Every Wednesday' },
  { value: 'weekly:fri', label: 'Every Friday' },
];

export function TaskForm({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isEditing = false,
}: TaskFormProps) {
  const [formData, setFormData] = useState<TaskFormData>({
    ...defaultData,
    ...initialData,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [suggestedSubtasks, setSuggestedSubtasks] = useState<
    { title: string; durationMins: number }[]
  >([]);
  
  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({ ...defaultData, ...initialData });
      setSuggestedSubtasks([]);
    }
  }, [isOpen, initialData]);
  
  // Update subtask suggestions when duration changes
  useEffect(() => {
    if (shouldSuggestSubtasks(formData.durationMins) && formData.title) {
      const suggestions = suggestSubtasks(
        formData.title,
        formData.durationMins,
        formData.category
      );
      setSuggestedSubtasks(suggestions);
    } else {
      setSuggestedSubtasks([]);
    }
  }, [formData.durationMins, formData.title, formData.category]);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onSubmit(formData);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const updateField = <K extends keyof TaskFormData>(
    field: K,
    value: TaskFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };
  
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'New Task'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Title - Always visible */}
        <Input
          label="What needs to be done?"
          value={formData.title}
          onChange={(e) => updateField('title', e.target.value)}
          placeholder="Enter task title..."
          autoFocus
        />
        
        {/* Duration slider */}
        <Slider
          label="How long will it take?"
          value={formData.durationMins}
          onChange={(v) => updateField('durationMins', v)}
          min={5}
          max={240}
          step={5}
          valueFormatter={(v) => {
            if (v < 60) return `${v} min`;
            const h = Math.floor(v / 60);
            const m = v % 60;
            return m ? `${h}h ${m}m` : `${h}h`;
          }}
          markers={[
            { value: 15, label: '15m' },
            { value: 60, label: '1h' },
            { value: 120, label: '2h' },
            { value: 240, label: '4h' },
          ]}
        />
        
        {/* Subtask suggestions */}
        {suggestedSubtasks.length > 0 && (
          <div className="bg-slate-800/50 rounded-xl p-4">
            <p className="text-sm font-medium text-slate-300 mb-2">
              💡 Suggested micro-steps:
            </p>
            <ul className="space-y-1.5">
              {suggestedSubtasks.map((s, i) => (
                <li key={i} className="flex items-center gap-2 text-sm text-slate-400">
                  <span className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-xs">
                    {i + 1}
                  </span>
                  <span>{s.title}</span>
                  <span className="text-slate-500">({s.durationMins}m)</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        
        {/* Priority */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            Priority
          </label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateField('priority', p)}
                className={`
                  flex-1 py-2.5 rounded-xl text-lg transition-all duration-200
                  ${
                    formData.priority >= p
                      ? 'bg-amber-500/20 text-amber-400 border-2 border-amber-500/50'
                      : 'bg-slate-800 text-slate-500 border-2 border-transparent'
                  }
                `}
              >
                ★
              </button>
            ))}
          </div>
        </div>
        
        {/* Energy & Category row */}
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Energy needed"
            value={formData.energy}
            onChange={(e) => updateField('energy', e.target.value as 'low' | 'med' | 'high')}
            options={energyOptions}
          />
          <Select
            label="Category"
            value={formData.category}
            onChange={(e) => updateField('category', e.target.value)}
            options={categories}
          />
        </div>
        
        {/* Aversion/Dread */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">
            How much do you dread this?
          </label>
          <div className="flex gap-2">
            {['😊', '🙂', '😐', '😬', '😰'].map((emoji, i) => (
              <button
                key={i}
                type="button"
                onClick={() => updateField('aversion', i + 1)}
                className={`
                  flex-1 py-2.5 rounded-xl text-2xl transition-all duration-200
                  ${
                    formData.aversion === i + 1
                      ? 'bg-slate-700 ring-2 ring-amber-400 scale-110'
                      : 'bg-slate-800/50 hover:bg-slate-700/50'
                  }
                `}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        
        {/* Advanced options accordion */}
        <Accordion title="⚙️ More options">
          <div className="space-y-4">
            {/* Description */}
            <TextArea
              label="Notes (optional)"
              value={formData.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Any additional details..."
              rows={3}
            />
            
            {/* Deadline */}
            <Input
              type="datetime-local"
              label="Deadline (optional)"
              value={formData.deadline}
              onChange={(e) => updateField('deadline', e.target.value)}
            />
            
            {/* Earliest start */}
            <Input
              type="datetime-local"
              label="Can't start before (optional)"
              value={formData.earliestStart}
              onChange={(e) => updateField('earliestStart', e.target.value)}
            />
            
            {/* Splitting */}
            <Toggle
              checked={formData.canSplit}
              onChange={(v) => updateField('canSplit', v)}
              label="Can be split"
              description="Allow breaking into smaller chunks"
            />
            
            {formData.canSplit && (
              <Slider
                label="Minimum chunk size"
                value={formData.minChunkMins}
                onChange={(v) => updateField('minChunkMins', v)}
                min={10}
                max={60}
                step={5}
                valueFormatter={(v) => `${v} min`}
              />
            )}
            
            {/* Recurring */}
            <Toggle
              checked={formData.isRecurring}
              onChange={(v) => updateField('isRecurring', v)}
              label="Recurring task"
              description="Repeats on a schedule"
            />
            
            {formData.isRecurring && (
              <Select
                label="Repeat"
                value={formData.recurrenceRule}
                onChange={(e) => updateField('recurrenceRule', e.target.value)}
                options={recurrenceOptions}
              />
            )}
          </div>
        </Accordion>
        
        {/* Submit buttons */}
        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            fullWidth
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={isSubmitting}
            disabled={!formData.title.trim()}
          >
            {isEditing ? 'Save' : 'Add Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
