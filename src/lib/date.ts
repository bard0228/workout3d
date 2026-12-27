const TAIPEI_TZ = 'Asia/Taipei';
const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

/** Returns YYYY-MM-DD in Asia/Taipei timezone (ADR-02) */
export function ymdTaipei(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TAIPEI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Formats header date strictly as xxxx年xx月xx日週x in Asia/Taipei */
export function formatTaipeiHeaderDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TAIPEI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  const year = parts.find(p => p.type === 'year')?.value ?? '2026';
  const month = parts.find(p => p.type === 'month')?.value ?? '01';
  const day = parts.find(p => p.type === 'day')?.value ?? '01';
  const wdMap: Record<string, string> = { Sun: '日', Mon: '一', Tue: '二', Wed: '三', Thu: '四', Fri: '五', Sat: '六' };
  const wdRaw = parts.find(p => p.type === 'weekday')?.value ?? 'Sun';
  const wd = wdMap[wdRaw] ?? WEEKDAYS_ZH[date.getDay()];
  return `${year}年${month}月${day}日週${wd}`;
}

/** Formats YYYY-MM-DD as MM/DD 週x */
export function formatShortDateZh(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const wd = WEEKDAYS_ZH[dt.getUTCDay()];
  return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} 週${wd}`;
}

/** Returns Monday-Sunday [from, toExclusive] YYYY-MM-DD boundaries in Asia/Taipei */
export function weekRangeTaipei(weekOffset = 0, now: Date = new Date()): { from: string; toInclusive: string; toExclusive: string } {
  const today = ymdTaipei(now);
  const [y, m, d] = today.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayOfWeek = base.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = (dayOfWeek + 6) % 7;
  base.setUTCDate(base.getUTCDate() - diffToMonday - 7 * weekOffset);

  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;

  const from = fmt(base);
  const endIncl = new Date(base);
  endIncl.setUTCDate(endIncl.getUTCDate() + 6);
  const endExcl = new Date(base);
  endExcl.setUTCDate(endExcl.getUTCDate() + 7);
  return { from, toInclusive: fmt(endIncl), toExclusive: fmt(endExcl) };
}
