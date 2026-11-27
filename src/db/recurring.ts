import { formatRRule, parseRRule, type Recurrence } from '@/lib/recurrence';
import { dateKey, toLocalIso } from '@/lib/time';

import { newId } from './ids';
import { getTask, materialize, storedDaysOf } from './occurrences';
import type { Task } from './schema';
import { taskTable } from './tables';
import { clearTaskTime, setTaskTime, taskDay, updateTask } from './tasks';

const now = () => toLocalIso(new Date());

export function seriesOf(task: Task): Task | null {
  return task.series_id ? (taskTable.get(task.series_id) ?? null) : null;
}

export function recurrenceOf(task: Task): { rule: Recurrence; start: string } | null {
  const series = seriesOf(task);
  const rule = series && parseRRule(series.rrule);
  const start = series && taskDay(series);
  return rule && start ? { rule, start } : null;
}

export function makeRecurring(task: Task, rule: Recurrence) {
  if (task.series_id) return setRecurrence(task, rule);
  if (!taskDay(task)) updateTask(task.id, { all_day_date: dateKey(new Date()) });
  const current = taskTable.get(task.id) ?? task;
  const day = taskDay(current)!;
  const stamp = now();
  const series: Task = {
    ...current,
    id: newId(),
    rrule: formatRRule(rule),
    series_id: null,
    occurrence_date: null,
    status: 'open',
    completed_at: null,
    created_at: stamp,
    updated_at: stamp,
  };
  taskTable.insert(series);
  updateTask(task.id, { series_id: series.id, occurrence_date: day });
}

export function setRecurrence(task: Task, rule: Recurrence) {
  const series = seriesOf(task);
  if (series) updateTask(series.id, { rrule: formatRRule(rule) });
}

export function stopRecurring(task: Task) {
  const series = seriesOf(task);
  if (!series) return;
  materialize(task.id);
  const detach = { series_id: null, occurrence_date: null };
  updateTask(task.id, detach);
  const drop: string[] = [];
  for (const day of storedDaysOf(series.id)) {
    if (day.id === task.id) continue;
    if (day.status === 'done') updateTask(day.id, detach);
    else drop.push(day.id);
  }
  taskTable.delete([...drop, series.id]);
}

export function updateAllDays(task: Task, patch: Partial<Task>) {
  const series = seriesOf(task);
  if (!series) return updateTask(task.id, patch);
  updateTask(series.id, patch);
  for (const day of storedDaysOf(series.id)) {
    if (day.status !== 'cancelled') updateTask(day.id, patch);
  }
}

const openDays = (seriesId: string) => storedDaysOf(seriesId).filter((d) => d.status === 'open');

export function setAllDaysTime(task: Task, start: number, end: number) {
  const series = seriesOf(task);
  if (!series) return setTaskTime(task.id, start, end);
  setTaskTime(series.id, start, end);
  for (const day of openDays(series.id)) setTaskTime(day.id, start, end);
  if (taskTable.get(task.id)) setTaskTime(task.id, start, end);
}

export function clearAllDaysTime(task: Task) {
  const series = seriesOf(task);
  if (!series) return clearTaskTime(task.id);
  clearTaskTime(series.id);
  for (const day of openDays(series.id)) clearTaskTime(day.id);
  if (taskTable.get(task.id)) clearTaskTime(task.id);
}

export function deleteThisDay(id: string) {
  if (!getTask(id)) return;
  updateTask(id, { status: 'cancelled', completed_at: null });
}

export function deleteAllDays(task: Task) {
  const series = seriesOf(task);
  if (!series) return;
  taskTable.delete([...storedDaysOf(series.id).map((d) => d.id), series.id]);
}
