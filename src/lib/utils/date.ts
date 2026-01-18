import { format, parseISO, startOfDay, endOfDay, addMinutes, isSameDay } from 'date-fns';

/**
 * Parse a time string (HH:mm) to a Date on a given day
 */
export function parseTimeOnDay(timeStr: string, date: Date): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const result = startOfDay(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

/**
 * Format a Date to a time string (HH:mm)
 */
export function formatTime(date: Date): string {
  return format(date, 'HH:mm');
}

/**
 * Format a Date to a date string (YYYY-MM-DD)
 */
export function formatDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Format duration in minutes to human readable string
 */
export function formatDuration(mins: number): string {
  if (mins < 60) {
    return `${mins}m`;
  }
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  if (remainingMins === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${remainingMins}m`;
}

/**
 * Calculate minutes remaining today from a given time
 */
export function minutesRemainingToday(from: Date): number {
  const end = endOfDay(from);
  return Math.max(0, Math.floor((end.getTime() - from.getTime()) / 60000));
}

/**
 * Get the current time rounded to the nearest 5 minutes
 */
export function getRoundedNow(): Date {
  const now = new Date();
  const mins = now.getMinutes();
  const rounded = Math.ceil(mins / 5) * 5;
  now.setMinutes(rounded, 0, 0);
  return now;
}

/**
 * Check if a date is today
 */
export function isToday(date: Date): boolean {
  return isSameDay(date, new Date());
}

/**
 * Parse ISO date string safely
 */
export function safeParseDate(dateStr: string | null | undefined): Date | undefined {
  if (!dateStr) return undefined;
  try {
    return parseISO(dateStr);
  } catch {
    return undefined;
  }
}

/**
 * Get display string for time remaining until deadline
 */
export function getDeadlineDisplay(deadline: Date): string {
  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();
  
  if (diffMs < 0) {
    const overdueMins = Math.abs(diffMs) / 60000;
    if (overdueMins < 60) return `${Math.round(overdueMins)}m overdue`;
    if (overdueMins < 1440) return `${Math.round(overdueMins / 60)}h overdue`;
    return `${Math.round(overdueMins / 1440)}d overdue`;
  }
  
  const diffMins = diffMs / 60000;
  if (diffMins < 60) return `${Math.round(diffMins)}m left`;
  if (diffMins < 1440) return `${Math.round(diffMins / 60)}h left`;
  return `${Math.round(diffMins / 1440)}d left`;
}
