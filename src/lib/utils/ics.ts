/**
 * ICS (iCalendar) export utility
 */

import { createEvents, EventAttributes } from 'ics';

interface CalendarBlock {
  id: string;
  title: string;
  startTime: Date;
  endTime: Date;
  description?: string;
  category?: string;
}

/**
 * Generate ICS file content from schedule blocks
 */
export async function generateICS(blocks: CalendarBlock[]): Promise<string> {
  const events: EventAttributes[] = blocks.map((block) => {
    const start = block.startTime;
    const end = block.endTime;
    
    return {
      uid: block.id,
      title: block.title,
      start: [
        start.getFullYear(),
        start.getMonth() + 1,
        start.getDate(),
        start.getHours(),
        start.getMinutes(),
      ],
      end: [
        end.getFullYear(),
        end.getMonth() + 1,
        end.getDate(),
        end.getHours(),
        end.getMinutes(),
      ],
      description: block.description || '',
      categories: block.category ? [block.category] : undefined,
    };
  });
  
  return new Promise((resolve, reject) => {
    createEvents(events, (error, value) => {
      if (error) {
        reject(error);
      } else {
        resolve(value);
      }
    });
  });
}

/**
 * Download ICS file in browser
 */
export function downloadICS(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
