# Product Decisions: ADHD UX Choices

This document explains the key UX decisions made to optimize MuchTodo for users with ADHD.

## Core Principles

### 1. Reduce Friction at Every Step

**Problem**: ADHD brains struggle with task initiation. Every extra step is a potential dropout point.

**Solutions**:
- **Sticky Quick Capture**: The task input is always visible at the bottom of the Tasks screen. No need to navigate or tap a FAB.
- **Smart Defaults**: All task fields have sensible defaults. You can add a task with just a title.
- **One-Tap Actions**: Big buttons for Start/Pause/Done/Skip. No confirmation dialogs for common actions.
- **Progressive Disclosure**: Advanced options (deadline, recurrence, etc.) are hidden behind "More options" accordion. Most users never need them.

### 2. Reduce Decision Fatigue

**Problem**: Having to decide "what to work on now" is exhausting for ADHD brains.

**Solutions**:
- **Automatic Scheduling**: The optimizer decides the order. You just follow the plan.
- **"Now" Screen Focus**: Shows ONE task at a time. No overwhelming list of everything.
- **Two Simple Modes**: Instead of 50 settings, just choose "Gentle" or "Sprint" day.
- **Auto-Replan on Skip**: Don't waste mental energy re-prioritizing. The system does it.

### 3. Leverage ADHD Strengths

**Problem**: Traditional task managers fight against ADHD tendencies instead of working with them.

**Solutions**:
- **"Eat the Frog" First**: High-aversion tasks are scheduled early when willpower is highest.
- **Energy Matching**: Schedule high-energy tasks during peak hours.
- **Hyperfocus Support**: Sprint mode packs tasks tightly for those productive bursts.
- **Context Grouping**: Minimize category switches to maintain flow state.

### 4. Make Progress Visible

**Problem**: ADHD brains need external motivation and instant feedback.

**Solutions**:
- **Big Progress Ring**: The Now screen shows a prominent visual timer.
- **Immediate Completion Feedback**: Tasks turn green immediately when marked done.
- **Daily Completion %**: See your progress on the Plan screen.
- **Weekly Analytics**: Track patterns over time in Settings.

### 5. Forgive and Adapt

**Problem**: Rigid systems break down when ADHD causes schedule slippage.

**Solutions**:
- **Easy Skip**: No guilt—just tap "Skip & Reschedule" and move on.
- **Smart Replan**: The system respects locked/completed blocks and only shuffles what's needed.
- **Flexible Deadlines**: Deadlines are soft constraints with heavy penalties, not hard blocks.
- **Pause Support**: Take a break without losing your place.

## Specific UI Decisions

### Mobile-First Bottom Navigation

**Why**: 
- Thumb-friendly for one-handed phone use
- The most common screens are one tap away
- "Now" button is prominently centered and elevated

**Tabs**:
1. **Tasks**: Where you capture and manage your task list
2. **Plan**: Where you see and generate day plans
3. **Now**: The focus mode for active work (center, highlighted)
4. **Settings**: Configuration (less frequent access)

### Large Tap Targets

**Why**: 
- ADHD often comes with motor coordination challenges
- Frustrating mis-taps break focus
- Minimum 44×44px targets per Apple HIG

**Examples**:
- Task checkboxes: 28px visible, 44px tap area
- Buttons: min-height 44-64px
- Priority/aversion selectors: large emoji buttons

### Visual Priority System

**Why**: Stars and emojis are faster to process than text labels.

**Implementation**:
- **Priority**: 1-5 stars (★★★★★)
- **Aversion**: Emoji scale (😊 🙂 😐 😬 😰)
- **Energy**: Color-coded badges (blue/amber/red)

### Time Estimation Slider

**Why**: 
- Typing exact minutes is tedious
- Slider with preset markers (15m, 1h, 2h, 4h) guides estimation
- Visual feedback as you drag

### Subtask Auto-Suggestions

**Why**:
- Breaking down large tasks is hard for ADHD brains
- Automatically suggesting 2-5 micro-steps reduces cognitive load
- Pattern-based suggestions feel natural

**How it works**:
- Tasks over 60 minutes trigger suggestions
- Title/category keywords map to task patterns
- Suggestions are heuristic-based (no LLM needed)

### Two Planning Modes

**Why**: 
- Some days you can hyperfocus; other days you can't
- Instead of tweaking 10 settings, pick one mode
- Clear expectations: "Gentle = more breaks, Sprint = get stuff done"

**Gentle Day**:
- 10-min buffers between tasks
- Longer breaks
- Lower context switch penalty
- More conservative scheduling

**Sprint Day**:
- 5-min buffers
- Shorter breaks
- Tighter packing
- Efficiency bonus in scoring

### "Why Here" Explanations

**Why**:
- Understanding the "why" builds trust in the system
- Helps users learn to plan better over time
- Reduces the urge to manually override

**Implementation**:
- Each block shows top 3 placement reasons
- Reasons derived from scoring components
- Toggle visibility with eye icon

## ADHD-Specific Anti-Patterns Avoided

### ❌ Notification Overload
We don't spam with notifications. The user checks in when ready.

### ❌ Guilt-Inducing Messaging
No "You didn't complete your task!" messages. Skip is just skip.

### ❌ Infinite Scrolling
Task list is finite and paginated. Plan shows one day at a time.

### ❌ Complex Onboarding
No multi-step setup wizard. Add a task immediately on first load.

### ❌ Gamification Pressure
No streaks to maintain. Take a day off without penalty.

### ❌ Time Tracking Anxiety
Timer shows elapsed time, not countdown pressure.

## Future Considerations

### Potential Additions
- Voice input for quick capture
- Widget for home screen quick add
- Pomodoro timer integration
- Medication reminder integration
- Focus music integration

### What We're NOT Adding
- Social features (comparison = anxiety)
- Complex recurring patterns (keep it simple)
- AI suggestions that feel unpredictable
- Mandatory features that add friction

## Conclusion

Every design decision in MuchTodo asks: "Does this help or hinder an ADHD brain?"

The goal is a tool that:
1. Gets out of the way during capture
2. Does the hard scheduling work for you
3. Keeps you focused during execution
4. Forgives when life happens
5. Shows progress to maintain motivation

---

*"The best ADHD tool is one you actually use."*
