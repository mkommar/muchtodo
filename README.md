# MuchTodo - ADHD Task Planner

An ADHD-friendly task planner that helps you capture tasks quickly and automatically plans your day using a metaheuristics-based scheduler.

![MuchTodo](https://via.placeholder.com/800x400/0f172a/f59e0b?text=MuchTodo+ADHD+Task+Planner)

## ✨ Features

- **Quick Capture**: Low-friction task entry that's always accessible
- **Smart Scheduling**: Simulated Annealing optimizer creates realistic day plans
- **Two Planning Modes**:
  - 🌿 **Gentle Day**: More breaks, fewer context switches, wider buffers
  - ⚡ **Sprint Day**: Tighter packing for maximum productivity
- **Focus Mode**: Big, thumb-friendly controls for Start/Pause/Done/Skip
- **Auto-Replan**: Skip a task? The day replans automatically
- **Energy Matching**: Schedule high-energy tasks during your peak hours
- **Eat the Frog**: High-dread tasks get scheduled early
- **Progress Tracking**: See your completion rate and analytics
- **ICS Export**: Download your plan to any calendar app

## 🚀 Quick Start

### Option 1: With Turso (Cloud SQLite)

```bash
# 1. Install dependencies
npm install

# 2. Set environment variables
export TURSO_DATABASE_URL="libsql://your-db.turso.io"
export TURSO_AUTH_TOKEN="your-token"

# 3. Set up Turso database with tables and seed data
npm run db:setup-turso

# 4. Start the development server
npm run dev
```

### Option 2: With Local SQLite

```bash
# 1. Install dependencies
npm install

# 2. Set up the database
npx prisma db push

# 3. Seed with demo data
npx prisma db seed

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

Create a `.env.local` file:

```env
# For Turso (cloud database)
TURSO_DATABASE_URL="libsql://your-database.turso.io"
TURSO_AUTH_TOKEN="your-auth-token"

# For local SQLite (fallback)
DATABASE_URL="file:./prisma/dev.db"
```

## 📱 Mobile-First Design

MuchTodo is designed for mobile-first usage:

- **Bottom Navigation**: Easy thumb access to all sections
- **Large Tap Targets**: Minimum 44px touch targets everywhere
- **Sticky Quick Capture**: Always visible input for adding tasks
- **Progressive Disclosure**: Advanced options hidden behind accordions
- **Offline-Ready**: Works great on mobile devices

## 🧠 How the Scheduler Works

The scheduler uses **Simulated Annealing**, a metaheuristics algorithm that finds near-optimal task orderings by exploring the solution space intelligently.

### State Representation
- Task ordering (sequence of tasks)
- Split decisions (which tasks to break into chunks)
- Time slot assignments (computed from ordering)

### Neighbor Operators
- **Swap**: Exchange positions of two tasks
- **Move**: Relocate a task to a different position
- **Toggle Split**: Enable/disable splitting for a task

### Objective Function

The optimizer minimizes a weighted sum of penalties:

**Hard Constraints** (heavily penalized):
- No overlapping blocks
- Stay within availability windows
- Respect deadlines (late = very high penalty)

**Soft Preferences**:
- Minimize context switches (category changes)
- Minimize task fragmentation (splits)
- Match energy levels to time of day
- Schedule high-aversion tasks earlier ("eat the frog")
- Respect gentle vs sprint mode preferences

## ⚙️ Configuration

### Availability Windows
Set your working hours in Settings. Multiple windows supported (e.g., morning + afternoon blocks).

### Energy Curve
Choose your peak energy time:
- 🌅 Morning (8am - 12pm)
- ☀️ Afternoon (1pm - 5pm)
- 🌙 Evening (6pm - 10pm)

### Break Settings
- Short break duration (5-20 min)
- Long break duration (15-60 min)
- Work before break (30-90 min)

## 📁 Project Structure

```
muchtodo/
├── prisma/
│   ├── schema.prisma      # Database schema
│   └── seed.ts            # Demo data
├── src/
│   ├── app/               # Next.js App Router pages
│   │   ├── tasks/         # Task list page
│   │   ├── plan/          # Day plan page
│   │   ├── now/           # Focus mode page
│   │   └── settings/      # Settings page
│   ├── components/
│   │   ├── ui/            # Base UI components
│   │   ├── layout/        # Layout components
│   │   ├── tasks/         # Task-related components
│   │   ├── plan/          # Plan-related components
│   │   └── now/           # Focus mode components
│   └── lib/
│       ├── actions/       # Server actions
│       ├── db/            # Database client
│       ├── optimizer/     # Simulated Annealing scheduler
│       ├── schemas.ts     # Zod validation schemas
│       └── utils/         # Utility functions
└── docs/
    └── PRODUCT_DECISIONS.md
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

Tests cover:
- Feasibility constraints (no overlap, availability)
- Objective scoring components
- Replan with locked blocks
- Edge cases (empty schedule, capacity exceeded)

## 🔧 Tuning Weights

The optimizer weights can be adjusted in `src/lib/optimizer/scoring.ts`:

```typescript
export const WEIGHTS = {
  // Hard constraint penalties (very high)
  OVERLAP_PENALTY: 10000,
  OUTSIDE_AVAILABILITY_PENALTY: 10000,
  DEADLINE_VIOLATION_BASE: 5000,
  DEADLINE_VIOLATION_PER_HOUR: 1000,
  
  // Soft penalties
  CONTEXT_SWITCH_PENALTY: 50,      // Reduce to allow more switching
  FRAGMENTATION_PER_SPLIT: 30,     // Reduce to allow more splits
  ENERGY_MISMATCH: 40,             // Reduce to ignore energy matching
  AVERSION_EARLY_BONUS: 25,        // Increase to prioritize "eat the frog"
  PRIORITY_WEIGHT: 20,             // Increase to favor high-priority tasks
  DISRUPTION_PER_MOVE: 100,        // Increase for more stable replans
};
```

### SA Parameters

In `src/lib/optimizer/simulated-annealing.ts`:

```typescript
const INITIAL_TEMPERATURE = 1000;  // Higher = more exploration
const COOLING_RATE = 0.995;        // Lower = slower cooling
const MIN_TEMPERATURE = 0.1;       // Stop when reached
const MAX_ITERATIONS = 5000;       // Max iterations
const MAX_TIME_MS = 3000;          // 3 second timeout
```

## 📦 Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm start` | Start production server |
| `npm test` | Run tests |
| `npm run lint` | Run ESLint |
| `npx prisma studio` | Open database browser |
| `npx prisma migrate dev` | Run migrations |
| `npx prisma db seed` | Seed database |

## 🎯 Demo Workflow

1. **Add Tasks**: Go to Tasks tab, use quick capture or tap "New" for detailed entry
2. **Generate Plan**: Go to Plan tab, select mode (Gentle/Sprint), tap "Generate Plan"
3. **Start Now**: Go to Now tab, see your current task, tap "Start Task"
4. **Complete or Skip**: Tap "Done" when finished, or "Skip & Reschedule" to replan
5. **Export**: From Plan tab, tap 📤 to download ICS file

## 🛠️ Tech Stack

- **Framework**: Next.js 14+ (App Router)
- **Language**: TypeScript
- **Styling**: TailwindCSS
- **Database**: SQLite + Prisma
- **Validation**: Zod
- **Testing**: Vitest
- **Optimizer**: Custom Simulated Annealing implementation

## 📄 License

MIT

---

Built with 💛 for ADHD brains
