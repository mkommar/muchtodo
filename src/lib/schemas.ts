import { z } from 'zod';

// Energy levels
export const EnergyLevel = z.enum(['low', 'med', 'high']);
export type EnergyLevel = z.infer<typeof EnergyLevel>;

// Plan modes
export const PlanMode = z.enum(['gentle', 'sprint']);
export type PlanMode = z.infer<typeof PlanMode>;

// Peak energy time
export const PeakEnergyTime = z.enum(['morning', 'afternoon', 'evening']);
export type PeakEnergyTime = z.infer<typeof PeakEnergyTime>;

// Task status
export const TaskStatus = z.enum(['pending', 'completed', 'skipped', 'archived']);
export type TaskStatus = z.infer<typeof TaskStatus>;

// Block status
export const BlockStatus = z.enum(['scheduled', 'in_progress', 'completed', 'skipped']);
export type BlockStatus = z.infer<typeof BlockStatus>;

// Block type
export const BlockType = z.enum(['task', 'break', 'buffer']);
export type BlockType = z.infer<typeof BlockType>;

// Recurrence rule
export const RecurrenceRule = z.string().regex(/^(daily|weekly:[a-z,]+)$/).optional();

// Create task schema
export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  description: z.string().max(1000).optional(),
  durationMins: z.number().int().min(5).max(240).default(30),
  deadline: z.string().datetime().optional().nullable(),
  earliestStart: z.string().datetime().optional().nullable(),
  energy: EnergyLevel.default('med'),
  priority: z.number().int().min(1).max(5).default(3),
  category: z.string().max(50).default('general'),
  aversion: z.number().int().min(1).max(5).default(1),
  canSplit: z.boolean().default(false),
  minChunkMins: z.number().int().min(5).max(60).default(15),
  isRecurring: z.boolean().default(false),
  recurrenceRule: z.string().optional().nullable(),
});

export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

// Update task schema
export const UpdateTaskSchema = CreateTaskSchema.partial().extend({
  id: z.string().uuid(),
  status: TaskStatus.optional(),
});

export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

// Subtask schema
export const SubtaskSchema = z.object({
  id: z.string().uuid().optional(),
  taskId: z.string().uuid(),
  title: z.string().min(1).max(200),
  durationMins: z.number().int().min(5).max(60).default(15),
  order: z.number().int().default(0),
  completed: z.boolean().default(false),
});

export type SubtaskInput = z.infer<typeof SubtaskSchema>;

// Availability window
export const AvailabilityWindowSchema = z.object({
  start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

export type AvailabilityWindow = z.infer<typeof AvailabilityWindowSchema>;

// Settings schema
export const SettingsSchema = z.object({
  availabilityWindows: z.array(AvailabilityWindowSchema).min(1),
  peakEnergyTime: PeakEnergyTime.default('morning'),
  shortBreakMins: z.number().int().min(5).max(30).default(10),
  longBreakMins: z.number().int().min(15).max(60).default(30),
  workBlockMaxMins: z.number().int().min(45).max(90).default(60),
  defaultMode: PlanMode.default('gentle'),
  gentleBufferMins: z.number().int().min(5).max(20).default(10),
  sprintBufferMins: z.number().int().min(0).max(10).default(5),
  contextSwitchPenalty: z.number().min(0).max(3).default(1.0),
});

export type SettingsInput = z.infer<typeof SettingsSchema>;

// Generate plan request
export const GeneratePlanSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: PlanMode.default('gentle'),
  taskIds: z.array(z.string().uuid()).optional(), // specific tasks or all pending
});

export type GeneratePlanInput = z.infer<typeof GeneratePlanSchema>;

// Block action schema
export const BlockActionSchema = z.object({
  blockId: z.string().uuid(),
  action: z.enum(['start', 'pause', 'complete', 'skip', 'lock', 'unlock']),
});

export type BlockActionInput = z.infer<typeof BlockActionSchema>;
