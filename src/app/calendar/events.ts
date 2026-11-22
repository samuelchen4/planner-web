import type { Calendar, ExternalEvent } from '@/db/schema';
import { addDays, dateKey, formatTime, MINUTES_PER_DAY, parseDateKey } from '@/lib/time';

export interface EventItem {
  id: string;
  title: string;
  color: string | null;
  tentative: boolean;
  label: string;
}

export interface TimedEvent extends EventItem {
  startMin: number;
  endMin: number;
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

export function safeColor(color: string | null | undefined): string | null {
  return color && HEX.test(color) ? color : null;
}

const minutesIn = (d: Date) => d.getHours() * 60 + d.getMinutes();

function push<T>(map: Map<string, T[]>, key: string, item: T) {
  const list = map.get(key);
  if (list) list.push(item);
  else map.set(key, [item]);
}

export function allDayKeys(start: string, end: string | null, keys: string[]): string[] {
  const last = end && end > start ? end : null;
  return keys.filter((k) => (last ? k >= start && k < last : k === start));
}

export function timedSegment(
  startIso: string,
  endIso: string | null,
  key: string,
): { startMin: number; endMin: number } | null {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : start;
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const dayStart = parseDateKey(key);
  const nextDay = addDays(dayStart, 1);
  const instant = end <= start;
  const covers = instant ? start >= dayStart && start < nextDay : start < nextDay && end > dayStart;
  if (!covers) return null;
  const startMin = start <= dayStart ? 0 : minutesIn(start);
  const endMin = instant ? startMin : end >= nextDay ? MINUTES_PER_DAY : minutesIn(end);
  return { startMin, endMin: Math.max(endMin, startMin) };
}

function sameDay(a: Date, b: Date) {
  return dateKey(a) === dateKey(b);
}

const dayLabel = (d: Date) =>
  d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

function spansDays(start: Date, end: Date) {
  if (sameDay(start, end)) return false;
  return !(sameDay(addDays(start, 1), end) && minutesIn(end) === 0);
}

export function timeLabel(startIso: string, endIso: string | null): string {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : start;
  if (end <= start) return formatTime(minutesIn(start));
  if (!spansDays(start, end)) {
    return `${formatTime(minutesIn(start))} – ${formatTime(minutesIn(end))}`;
  }
  return `${dayLabel(start)}, ${formatTime(minutesIn(start))} – ${dayLabel(end)}, ${formatTime(minutesIn(end))}`;
}

export function eventWhen(event: ExternalEvent): string {
  if (event.all_day_start) {
    const first = parseDateKey(event.all_day_start);
    const last =
      event.all_day_end && event.all_day_end > event.all_day_start
        ? addDays(parseDateKey(event.all_day_end), -1)
        : first;
    return sameDay(first, last)
      ? `All day · ${dayLabel(first)}`
      : `All day · ${dayLabel(first)} – ${dayLabel(last)}`;
  }
  if (!event.start_at) return '';
  const start = new Date(event.start_at);
  const end = event.end_at ? new Date(event.end_at) : start;
  const times = timeLabel(event.start_at, event.end_at);
  return end > start && spansDays(start, end) ? times : `${dayLabel(start)} · ${times}`;
}

export function eventsByDay(
  events: ExternalEvent[],
  calendars: Map<string, Calendar>,
  keys: string[],
) {
  const timed = new Map<string, TimedEvent[]>();
  const allDay = new Map<string, EventItem[]>();

  for (const event of events) {
    if (event.status === 'cancelled') continue;
    const calendar = calendars.get(event.calendar_id);
    if (calendar && !calendar.is_selected) continue;
    const base = {
      id: event.id,
      title: event.title,
      color: safeColor(calendar?.color),
      tentative: event.status === 'tentative',
    };

    if (event.all_day_start) {
      for (const key of allDayKeys(event.all_day_start, event.all_day_end, keys)) {
        push(allDay, key, { ...base, label: 'All day' });
      }
      continue;
    }
    if (!event.start_at) continue;
    const label = timeLabel(event.start_at, event.end_at);
    for (const key of keys) {
      const segment = timedSegment(event.start_at, event.end_at, key);
      if (segment) push(timed, key, { ...base, label, ...segment });
    }
  }

  return { timed, allDay };
}
