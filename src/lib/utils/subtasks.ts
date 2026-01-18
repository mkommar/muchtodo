/**
 * Auto-suggest subtasks for large tasks (>60 mins)
 * Simple heuristic-based approach without LLM
 */

interface SubtaskSuggestion {
  title: string;
  durationMins: number;
  order: number;
}

/**
 * Generate subtask suggestions based on task title and duration
 */
export function suggestSubtasks(
  taskTitle: string,
  durationMins: number,
  category: string
): SubtaskSuggestion[] {
  if (durationMins <= 60) {
    return [];
  }
  
  const numSubtasks = Math.min(5, Math.max(2, Math.ceil(durationMins / 30)));
  const chunkDuration = Math.ceil(durationMins / numSubtasks);
  
  // Common task patterns and their typical subtask structures
  const patterns: Record<string, (title: string) => string[]> = {
    // Writing tasks
    write: (title) => [
      `Research & outline: ${title}`,
      `Write first draft`,
      `Review and edit`,
      `Final polish`,
      `Proofread & publish`,
    ],
    // Development tasks
    build: (title) => [
      `Plan approach for: ${title}`,
      `Set up structure`,
      `Implement core logic`,
      `Test & debug`,
      `Refactor & clean up`,
    ],
    create: (title) => [
      `Plan: ${title}`,
      `Initial implementation`,
      `Refinement`,
      `Testing`,
      `Finalize`,
    ],
    // Design tasks
    design: (title) => [
      `Research & inspiration: ${title}`,
      `Sketch concepts`,
      `Create first version`,
      `Iterate & refine`,
      `Finalize design`,
    ],
    // Study tasks
    study: (title) => [
      `Preview material: ${title}`,
      `Active reading/watching`,
      `Take notes`,
      `Review & summarize`,
      `Practice/quiz`,
    ],
    learn: (title) => [
      `Introduction: ${title}`,
      `Core concepts`,
      `Practice exercises`,
      `Review`,
      `Apply knowledge`,
    ],
    // Planning tasks
    plan: (title) => [
      `Gather requirements: ${title}`,
      `Brainstorm options`,
      `Evaluate & decide`,
      `Document plan`,
      `Review & adjust`,
    ],
    // Cleaning/organizing tasks
    clean: (title) => [
      `Preparation: ${title}`,
      `Main cleaning`,
      `Detail work`,
      `Organization`,
      `Final check`,
    ],
    organize: (title) => [
      `Assessment: ${title}`,
      `Sort items`,
      `Create system`,
      `Implement`,
      `Label & document`,
    ],
    // Review tasks
    review: (title) => [
      `Initial scan: ${title}`,
      `Detailed review`,
      `Note issues`,
      `Research solutions`,
      `Document findings`,
    ],
  };
  
  // Find matching pattern
  const titleLower = taskTitle.toLowerCase();
  const categoryLower = category.toLowerCase();
  
  let subtaskTitles: string[] = [];
  
  for (const [pattern, generator] of Object.entries(patterns)) {
    if (titleLower.includes(pattern) || categoryLower.includes(pattern)) {
      subtaskTitles = generator(taskTitle);
      break;
    }
  }
  
  // Default generic subtasks if no pattern matches
  if (subtaskTitles.length === 0) {
    subtaskTitles = [
      `Start: ${taskTitle}`,
      `Continue working`,
      `Main work session`,
      `Review progress`,
      `Complete & wrap up`,
    ];
  }
  
  // Take only as many as needed
  return subtaskTitles.slice(0, numSubtasks).map((title, index) => ({
    title,
    durationMins: chunkDuration,
    order: index,
  }));
}

/**
 * Check if a task should suggest subtasks
 */
export function shouldSuggestSubtasks(durationMins: number): boolean {
  return durationMins > 60;
}
