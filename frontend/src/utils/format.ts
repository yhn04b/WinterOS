export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return getTodayDateString();
  }
  const d = new Date(0);
  d.setUTCFullYear(parts[0], parts[1] - 1, parts[2] + deltaDays);
  const year = String(d.getUTCFullYear()).padStart(4, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMinutes(minutes: number): string {
  const safe = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  if (safe < 60) {
    return `${safe} 分钟`;
  }
  const hours = Math.floor(safe / 60);
  const remain = safe % 60;
  if (remain === 0) {
    return `${hours} 小时`;
  }
  return `${hours} 小时 ${remain} 分钟`;
}

export function formatIsoDateTime(iso: string | null | undefined): string {
  if (!iso) return '暂无记录';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function triggerJsonDownload(data: unknown, filename: string): void {
  const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function calcPercent(part: number, total: number): number {
  if (!total || total <= 0 || !Number.isFinite(part)) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

export const MAX_PDF_SIZE_BYTES = 52428800; // 50 MiB

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return '未知大小';
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const FIRST_WEEK = '0001-01-01';
export const LAST_WEEK = '9999-12-27';
export const LAST_GOAL_WEEK = '9999-12-20';

export function getWeekStartDateString(dateStr?: string): string {
  const source = dateStr ?? getTodayDateString();
  const parts = source.split('-').map(Number);
  if (parts.length !== 3 || !parts.every(Number.isFinite)) {
    return getWeekStartDateString(getTodayDateString());
  }
  const d = new Date(0);
  d.setUTCFullYear(parts[0], parts[1] - 1, parts[2]);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return shiftDateString(source, diffToMonday);
}

export function shiftWeekStartString(weekStart: string, deltaWeeks: number): string {
  const monday = getWeekStartDateString(weekStart);
  const shifted = shiftDateString(monday, deltaWeeks * 7);
  if (shifted.length !== 10) return deltaWeeks < 0 ? FIRST_WEEK : LAST_WEEK;
  if (shifted < FIRST_WEEK) return FIRST_WEEK;
  return shifted > LAST_WEEK ? LAST_WEEK : shifted;
}

export function formatWeekRange(weekStart: string): string {
  const weekEnd = weekStart === LAST_WEEK ? '9999-12-31' : shiftDateString(weekStart, 6);
  return `${weekStart} ~ ${weekEnd}`;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}
