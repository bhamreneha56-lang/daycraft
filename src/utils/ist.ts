const IST_TZ = 'Asia/Kolkata';

export function getISTDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getISTTimeString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function getISTDateTimeString(date: Date = new Date()): string {
  return `${getISTDateString(date)} ${getISTTimeString(date)}`;
}

export function getISTClockString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatISTPrettyDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TZ,
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function addDaysIST(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getDayOfWeekIST(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getDayOfMonthIST(dateStr: string): number {
  return Number(dateStr.split('-')[2]);
}

export function getWeekRangeIST(dateStr: string): { start: string; end: string; dates: string[] } {
  const dow = getDayOfWeekIST(dateStr);
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const start = addDaysIST(dateStr, diffToMon);
  const dates = Array.from({ length: 7 }, (_, i) => addDaysIST(start, i));
  return { start, end: dates[6], dates };
}

export function getDateRangeIST(startStr: string, endStr: string): string[] {
  const result: string[] = [];
  let cur = startStr;
  let guard = 0;
  while (cur <= endStr && guard < 2000) {
    result.push(cur);
    cur = addDaysIST(cur, 1);
    guard++;
  }
  return result;
}

export function getMonthDaysGrid(year: number, monthIndex0: number): Array<{ date: string; inMonth: boolean; dayNum: number }> {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const startDow = firstDay.getUTCDay(); // 0=Sun
  const mondayOffset = startDow === 0 ? -6 : 1 - startDow; // Start grid on Monday
  const gridStart = new Date(Date.UTC(year, monthIndex0, 1 + mondayOffset));

  const cells: Array<{ date: string; inMonth: boolean; dayNum: number }> = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart.getTime() + i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    cells.push({
      date: iso,
      inMonth: dt.getUTCMonth() === monthIndex0,
      dayNum: dt.getUTCDate(),
    });
  }
  return cells;
}

export function getWeekDatesFrom(dateStr: string): string[] {
  const dow = getDayOfWeekIST(dateStr);
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const mon = addDaysIST(dateStr, diffToMon);
  return Array.from({ length: 7 }, (_, i) => addDaysIST(mon, i));
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
