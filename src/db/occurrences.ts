import { occurrenceId, occurrencesBetween, parseRRule } from '@/lib/recurrence';
import { dateKey, isoAtMinutes, minutesOfDay, parseDateKey, toLocalIso } from '@/lib/time';

import type { Task } from './schema';
import { taskTable } from './tables';

const virtualById = new Map<string, Task>();

const seriesStart = (series: Task) =>
  series.start_at ? dateKey(new Date(series.start_at)) : series.all_day_date;

function virtualDay(series: Task, day: string): Task {
  const base = {
    ...series,
    id: occurrenceId(series.id, day),
    rrule: null,
    series_id: series.id,
    occurrence_date: day,
    status: 'open' as const,
    completed_at: null,
  };
  if (!series.start_at) return { ...base, all_day_date: day };
  const startMin = minutesOfDay(series.start_at);
  const start = isoAtMinutes(toLocalIso(parseDateKey(day)), startMin);
  const durationMs = series.end_at
    ? new Date(series.end_at).getTime() - new Date(series.start_at).getTime()
    : null;
  return {
    ...base,
    all_day_date: null,
    start_at: start,
    end_at:
      durationMs === null ? null : toLocalIso(new Date(new Date(start).getTime() + durationMs)),
  };
}

export function withOccurrences(tasks: Task[], from: string, to: string): Task[] {
  const stored = new Set(
    tasks.filter((t) => t.series_id).map((t) => `${t.series_id}:${t.occurrence_date}`),
  );
  virtualById.clear();
  const out: Task[] = [];
  for (const task of tasks) {
    if (!task.rrule) {
      out.push(task);
      continue;
    }
    const rule = parseRRule(task.rrule);
    const start = seriesStart(task);
    if (!rule || !start) continue;
    for (const day of occurrencesBetween(rule, start, from, to)) {
      if (stored.has(`${task.id}:${day}`)) continue;
      const v = virtualDay(task, day);
      virtualById.set(v.id, v);
      out.push(v);
    }
  }
  return out;
}

export function getTask(id: string): Task | undefined {
  return taskTable.get(id) ?? virtualById.get(id);
}

export function materialize(id: string) {
  if (taskTable.get(id)) return;
  const v = virtualById.get(id);
  if (v) taskTable.insert({ ...v, updated_at: toLocalIso(new Date()) });
}

export const storedDaysOf = (seriesId: string) =>
  taskTable.all().filter((t) => t.series_id === seriesId);
