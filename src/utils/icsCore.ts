import { getISTDateTimeString } from './ist.ts';

export interface IcsTaskInput {
  id: number;
  title: string;
  description: string;
  scheduled_date: string;
  due_date: string;
  scheduled_time: string;
  duration_minutes: number;
  priority: string;
}

function formatIcsDateTime(dateStr: string, timeStr: string): string {
  const cleanDate = dateStr.replace(/-/g, '');
  if (!timeStr) return cleanDate;
  const [hh, mm] = timeStr.split(':');
  return `${cleanDate}T${(hh || '09').padStart(2, '0')}${(mm || '00').padStart(2, '0')}00`;
}

function addMinutesToTime(dateStr: string, timeStr: string, mins: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm + mins, 0));
  const yy = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  const h = String(dt.getUTCHours()).padStart(2, '0');
  const mi = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${yy}${mo}${da}T${h}${mi}00`;
}

function escapeIcs(text: string): string {
  return (text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function generateIcsCalendar(tasks: IcsTaskInput[]): string {
  const stamp = getISTDateTimeString().replace(/[- :]/g, '').replace(' ', 'T') + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Streak App//IST Calendar//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:Streak Calendar',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  for (const t of tasks) {
    const date = t.scheduled_date || t.due_date;
    if (!date) continue;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:streak-task-${t.id}@local`);
    lines.push(`DTSTAMP:${stamp}`);
    if (t.scheduled_time) {
      lines.push(`DTSTART;TZID=Asia/Kolkata:${formatIcsDateTime(date, t.scheduled_time)}`);
      lines.push(`DTEND;TZID=Asia/Kolkata:${addMinutesToTime(date, t.scheduled_time, t.duration_minutes || 60)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`);
    }
    lines.push(`SUMMARY:${escapeIcs(t.title)}`);
    if (t.description) {
      lines.push(`DESCRIPTION:${escapeIcs(t.description)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export interface ParsedIcsEvent {
  title: string;
  description: string;
  date: string;
  time: string;
}

export function parseIcsEvents(icsContent: string): ParsedIcsEvent[] {
  const unfolded = icsContent.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const events: ParsedIcsEvent[] = [];

  for (const block of blocks) {
    const endIdx = block.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);
    let title = '';
    let description = '';
    let dtstart = '';

    for (const line of lines) {
      if (line.startsWith('SUMMARY')) {
        title = line.slice(line.indexOf(':') + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').trim();
      } else if (line.startsWith('DESCRIPTION')) {
        description = line.slice(line.indexOf(':') + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').trim();
      } else if (line.startsWith('DTSTART')) {
        dtstart = line.slice(line.indexOf(':') + 1).trim();
      }
    }

    if (!title || !dtstart) continue;
    const match = dtstart.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
    if (!match) continue;
    const date = `${match[1]}-${match[2]}-${match[3]}`;
    const time = match[4] && match[5] ? `${match[4]}:${match[5]}` : '';
    events.push({ title, description, date, time });
  }
  return events;
}
