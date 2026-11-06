const DAY_MS = 86_400_000;

function pad(value: number): string {
	return String(value).padStart(2, '0');
}

/** YYYY-MM-DD of an instant in the local time zone. */
export function localDate(ms: number): string {
	const date = new Date(ms);
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today in the local time zone. */
export function todayIso(now = Date.now()): string {
	return localDate(now);
}

export function isIsoDate(value: string): boolean {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return false;
	const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
	return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]);
}

/**
 * The day of a frontmatter date: `2026-09-30`, or with a time. Obsidian's
 * metadata cache keeps dates as strings; anything else is null.
 */
export function dayOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const day = /^(\d{4}-\d{2}-\d{2})(?=$|[T ])/.exec(value.trim())?.[1];
	return day && isIsoDate(day) ? day : null;
}

/** Start of the suggestions window: `days` before now. */
export function windowStart(now: number, days: number): number {
	return now - days * DAY_MS;
}

/** "2:05:09", "50:45": hours only when there are any. */
export function formatDuration(seconds: number): string {
	const total = Math.max(0, Math.round(seconds));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const rest = total % 60;
	return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}
