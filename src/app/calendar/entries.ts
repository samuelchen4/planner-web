import type { Task } from '@/db/schema';
import { taskTimes } from '@/db/tasks';
import { dateKey, isoAtMinutes, MINUTES_PER_DAY, parseDateKey } from '@/lib/time';

import { priorityOf, type Priority } from '../task/priority';
import { timedSegment } from './events';

export interface CalendarItem {
  id: string;
  title: string;
  done: boolean;
  isList: boolean;
  hasNotes: boolean;
  isRecurring: boolean;
  priority: Priority;
}

export interface TimedItem extends CalendarItem {
  startMin: number;
  endMin: number;
  taskStart: number;
  taskEnd: number;
}

function push<T>(map: Map<string, T[]>, key: string, item: T) {
  const list = map.get(key);
  if (list) list.push(item);
  else map.set(key, [item]);
}

const daysBetween = (from: string, to: string) =>
  Math.round((parseDateKey(to).getTime() - parseDateKey(from).getTime()) / 86_400_000);

export function bucketByDay(tasks: Task[], todayKey: string, keys: string[]) {
  const timed = new Map<string, TimedItem[]>();
  const allDay = new Map<string, CalendarItem[]>();

  for (const task of tasks) {
    if (task.status === 'cancelled' || task.list_id || task.type === 'habit') continue;
    const item: CalendarItem = {
      id: task.id,
      title: task.title,
      done: task.status === 'done',
      isList: task.type === 'list',
      hasNotes: !!task.notes?.trim(),
      isRecurring: !!task.series_id,
      priority: priorityOf(task),
    };
    const times = taskTimes(task);
    if (task.start_at && times) {
      const startKey = dateKey(new Date(task.start_at));
      const endIso = isoAtMinutes(task.start_at, times.end);
      for (const key of keys) {
        const segment = timedSegment(task.start_at, endIso, key);
        if (!segment) continue;
        const taskStart = times.start - daysBetween(startKey, key) * MINUTES_PER_DAY;
        push(timed, key, {
          ...item,
          ...segment,
          taskStart,
          taskEnd: taskStart + times.end - times.start,
        });
      }
      continue;
    }
    if (item.isList && !task.all_day_date) continue;
    push(allDay, task.all_day_date ?? todayKey, item);
  }

  return { timed, allDay };
}
