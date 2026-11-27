import type { Task } from '@/db/schema';

export type Priority = 0 | 1 | 2 | 3;

export const PRIORITIES: { value: Priority; marks: string; label: string }[] = [
  { value: 0, marks: '', label: 'None' },
  { value: 1, marks: '!', label: 'Low' },
  { value: 2, marks: '!!', label: 'Med' },
  { value: 3, marks: '!!!', label: 'High' },
];

export const priorityOf = (task: Pick<Task, 'priority'>): Priority => {
  const p = Number(task.priority ?? 0);
  return p >= 1 && p <= 3 ? (p as Priority) : 0;
};

// Hex values live in design/tokens.cjs; the variables follow the colour scheme.
export const priorityColor = (priority: Priority): string | null =>
  priority ? `var(--priority-${priority})` : null;
