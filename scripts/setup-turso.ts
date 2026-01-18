/**
 * Setup script for Turso database
 * Creates all tables and seeds initial data
 * 
 * Usage: 
 * TURSO_DATABASE_URL="libsql://..." TURSO_AUTH_TOKEN="..." npx tsx scripts/setup-turso.ts
 */

import { createClient } from '@libsql/client';

const tursoUrl = process.env.TURSO_DATABASE_URL;
const tursoToken = process.env.TURSO_AUTH_TOKEN;

if (!tursoUrl || !tursoToken) {
  console.error('❌ Missing TURSO_DATABASE_URL or TURSO_AUTH_TOKEN environment variables');
  process.exit(1);
}

const client = createClient({
  url: tursoUrl,
  authToken: tursoToken,
});

const createTablesSql = `
-- Task table
CREATE TABLE IF NOT EXISTS Task (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  durationMins INTEGER NOT NULL DEFAULT 30,
  deadline TEXT,
  earliestStart TEXT,
  energy TEXT NOT NULL DEFAULT 'med',
  priority INTEGER NOT NULL DEFAULT 3,
  category TEXT NOT NULL DEFAULT 'general',
  aversion INTEGER NOT NULL DEFAULT 1,
  canSplit INTEGER NOT NULL DEFAULT 0,
  minChunkMins INTEGER NOT NULL DEFAULT 15,
  isRecurring INTEGER NOT NULL DEFAULT 0,
  recurrenceRule TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  completedAt TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Subtask table
CREATE TABLE IF NOT EXISTS Subtask (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  title TEXT NOT NULL,
  durationMins INTEGER NOT NULL DEFAULT 15,
  "order" INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (taskId) REFERENCES Task(id) ON DELETE CASCADE
);

-- TaskOccurrence table
CREATE TABLE IF NOT EXISTS TaskOccurrence (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  occurDate TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  completedAt TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (taskId) REFERENCES Task(id) ON DELETE CASCADE
);

-- DayPlan table
CREATE TABLE IF NOT EXISTS DayPlan (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL DEFAULT 'gentle',
  totalPlanned INTEGER NOT NULL DEFAULT 0,
  totalCompleted INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- PlanBlock table
CREATE TABLE IF NOT EXISTS PlanBlock (
  id TEXT PRIMARY KEY,
  dayPlanId TEXT NOT NULL,
  taskId TEXT,
  startTime TEXT NOT NULL,
  endTime TEXT NOT NULL,
  durationMins INTEGER NOT NULL,
  blockType TEXT NOT NULL DEFAULT 'task',
  status TEXT NOT NULL DEFAULT 'scheduled',
  isLocked INTEGER NOT NULL DEFAULT 0,
  isSplit INTEGER NOT NULL DEFAULT 0,
  splitIndex INTEGER,
  placementReasons TEXT,
  createdAt TEXT NOT NULL DEFAULT (datetime('now')),
  updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (dayPlanId) REFERENCES DayPlan(id) ON DELETE CASCADE,
  FOREIGN KEY (taskId) REFERENCES Task(id) ON DELETE SET NULL
);

-- Settings table
CREATE TABLE IF NOT EXISTS Settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  availabilityWindows TEXT NOT NULL DEFAULT '[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:30"}]',
  peakEnergyTime TEXT NOT NULL DEFAULT 'morning',
  shortBreakMins INTEGER NOT NULL DEFAULT 10,
  longBreakMins INTEGER NOT NULL DEFAULT 30,
  workBlockMaxMins INTEGER NOT NULL DEFAULT 60,
  defaultMode TEXT NOT NULL DEFAULT 'gentle',
  gentleBufferMins INTEGER NOT NULL DEFAULT 10,
  sprintBufferMins INTEGER NOT NULL DEFAULT 5,
  contextSwitchPenalty REAL NOT NULL DEFAULT 1.0,
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- NowSession table
CREATE TABLE IF NOT EXISTS NowSession (
  id TEXT PRIMARY KEY DEFAULT 'current',
  currentBlockId TEXT,
  status TEXT NOT NULL DEFAULT 'idle',
  startedAt TEXT,
  pausedAt TEXT,
  totalPausedMins INTEGER NOT NULL DEFAULT 0,
  updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_task_status ON Task(status);
CREATE INDEX IF NOT EXISTS idx_task_priority ON Task(priority);
CREATE INDEX IF NOT EXISTS idx_subtask_taskId ON Subtask(taskId);
CREATE INDEX IF NOT EXISTS idx_planblock_dayPlanId ON PlanBlock(dayPlanId);
CREATE INDEX IF NOT EXISTS idx_planblock_taskId ON PlanBlock(taskId);
`;

async function main() {
  console.log('🚀 Setting up Turso database...');
  console.log(`📡 Connecting to: ${tursoUrl}`);
  
  try {
    // Split into individual statements and execute
    const statements = createTablesSql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
    
    for (const sql of statements) {
      await client.execute(sql + ';');
    }
    
    console.log('✅ Tables created successfully!');
    
    // Insert default settings
    await client.execute(`
      INSERT OR IGNORE INTO Settings (id, updatedAt) 
      VALUES ('default', datetime('now'))
    `);
    console.log('✅ Default settings created');
    
    // Insert default NowSession
    await client.execute(`
      INSERT OR IGNORE INTO NowSession (id, updatedAt) 
      VALUES ('current', datetime('now'))
    `);
    console.log('✅ Default session created');
    
    // Seed sample tasks
    const tasks = [
      { title: 'Review quarterly report', durationMins: 45, energy: 'high', priority: 4, category: 'work', aversion: 3 },
      { title: 'Respond to emails', durationMins: 30, energy: 'low', priority: 3, category: 'work', aversion: 2 },
      { title: 'Workout - 30 min cardio', durationMins: 30, energy: 'high', priority: 4, category: 'health', aversion: 2 },
      { title: 'Learn TypeScript generics', durationMins: 60, energy: 'high', priority: 2, category: 'learning', aversion: 1 },
      { title: 'Clean kitchen', durationMins: 25, energy: 'med', priority: 3, category: 'personal', aversion: 4 },
      { title: 'Prepare presentation slides', durationMins: 90, energy: 'high', priority: 5, category: 'work', aversion: 4 },
      { title: 'Call mom', durationMins: 20, energy: 'low', priority: 3, category: 'social', aversion: 1 },
      { title: 'Organize desk', durationMins: 15, energy: 'low', priority: 2, category: 'personal', aversion: 2 },
    ];
    
    for (const task of tasks) {
      const id = crypto.randomUUID();
      await client.execute({
        sql: `INSERT INTO Task (id, title, durationMins, energy, priority, category, aversion, createdAt, updatedAt)
              VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
        args: [id, task.title, task.durationMins, task.energy, task.priority, task.category, task.aversion],
      });
    }
    
    console.log(`✅ Seeded ${tasks.length} sample tasks`);
    console.log('🎉 Database setup complete!');
    
  } catch (error) {
    console.error('❌ Error setting up database:', error);
    process.exit(1);
  }
}

main();
