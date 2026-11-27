import { CalendarDays, Clock, Flag, Repeat, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import type { Task } from '@/db/schema';
import { getTask } from '@/db/occurrences';
import {
  clearAllDaysTime,
  deleteAllDays,
  deleteThisDay,
  recurrenceOf,
  setAllDaysTime,
  stopRecurring,
  updateAllDays,
} from '@/db/recurring';
import { taskTable, useTasks } from '@/db/tables';
import {
  clearTaskTime,
  deleteTask,
  entriesOf,
  saveEntries,
  setTaskDate,
  setTaskTime,
  taskDay,
  taskTimes,
  toggleDone,
} from '@/db/tasks';
import { describeRecurrence } from '@/lib/recurrence';
import { clockMinutes, dateKey, MINUTES_PER_DAY, parseDateKey } from '@/lib/time';

import { Check, ChoiceDialog, ConfirmDialog, Modal } from '../ui';
import { PRIORITIES, priorityColor, priorityOf, type Priority } from './priority';
import { RepeatEditor } from './repeat-editor';
import { Subtasks } from './subtasks';

type Scope = 'this' | 'all';

const pad = (n: number) => String(n).padStart(2, '0');
const toInput = (m: number) => {
  const clock = clockMinutes(m);
  return `${pad(Math.floor(clock / 60))}:${pad(clock % 60)}`;
};
const fromInput = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
};

function firstStart(day: string | null): number {
  const now = new Date();
  if (day && day !== dateKey(now)) return 9 * 60;
  return Math.min(now.getHours() + 1, 22) * 60;
}

const field =
  'rounded-lg bg-card px-2.5 py-1.5 text-subhead tabular-nums text-ink outline-none [color-scheme:light] focus:ring-2 focus:ring-accent/40 dark:[color-scheme:dark]';

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 px-4 py-2">
      <span className="text-muted">{icon}</span>
      <span className="flex-1 text-subhead text-ink">{label}</span>
      {children}
    </div>
  );
}

function ClearButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-full p-1 text-subtle hover:bg-card hover:text-ink"
    >
      <X size={15} />
    </button>
  );
}

function PriorityPicker({ task }: { task: Task }) {
  const priority = priorityOf(task);
  const color = priorityColor(priority);
  return (
    <label className="relative rounded-lg focus-within:ring-2 focus-within:ring-accent/40">
      <span
        style={color ? { backgroundColor: color, borderColor: color } : undefined}
        className={`flex h-8 min-w-10 items-center justify-center rounded-lg border-2 px-2.5 text-subhead font-bold tracking-tight ${
          color ? (priority === 3 ? 'text-app' : 'text-ink') : 'border-border text-subtle'
        }`}
      >
        {PRIORITIES[priority].marks || '!'}
      </span>
      <select
        aria-label="Priority"
        value={priority}
        onChange={(e) => updateAllDays(task, { priority: Number(e.target.value) as Priority })}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {PRIORITIES.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function RepeatRow({ task, onEdit }: { task: Task; onEdit: () => void }) {
  const recurrence = recurrenceOf(task);
  return (
    <div className="flex min-h-[52px] items-center gap-3 px-4 py-2">
      <button
        type="button"
        onClick={onEdit}
        className="-my-2 flex min-w-0 flex-1 items-center gap-3 self-stretch text-left"
      >
        <span className="text-muted">
          <Repeat size={18} />
        </span>
        <span className="text-subhead text-ink">{recurrence ? 'Repeats' : 'Make recurring'}</span>
        <span className="min-w-0 flex-1 truncate text-right text-subhead text-muted">
          {recurrence ? describeRecurrence(recurrence.rule, recurrence.start) : ''}
        </span>
      </button>
      {task.series_id && <ClearButton label="Stop repeating" onClick={() => stopRecurring(task)} />}
    </div>
  );
}

function WhenCard({
  task,
  repeatable,
  onTime,
  onClearTime,
  onEditRepeat,
}: {
  task: Task;
  repeatable: boolean;
  onTime: (start: number, end: number) => void;
  onClearTime: () => void;
  onEditRepeat: () => void;
}) {
  const day = taskDay(task);
  const times = taskTimes(task);
  const recurring = !!task.series_id;
  return (
    <div className="divide-y divide-border rounded-2xl bg-app">
      <Row icon={<CalendarDays size={18} />} label="Date">
        <input
          type="date"
          aria-label="Date"
          value={day ?? ''}
          onChange={(e) =>
            setTaskDate(task.id, e.target.value ? parseDateKey(e.target.value) : null)
          }
          className={field}
        />
        {day && !recurring && (
          <ClearButton label="Remove date" onClick={() => setTaskDate(task.id, null)} />
        )}
      </Row>
      <Row icon={<Clock size={18} />} label="Time">
        {times ? (
          <>
            <input
              type="time"
              aria-label="Starts"
              step={300}
              value={toInput(times.start)}
              onChange={(e) => {
                if (!e.target.value) return;
                const start = fromInput(e.target.value);
                onTime(start, start + (times.end - times.start));
              }}
              className={field}
            />
            <span className="text-muted">–</span>
            <input
              type="time"
              aria-label="Ends"
              step={300}
              value={toInput(times.end)}
              onChange={(e) => {
                if (e.target.value) onTime(times.start, fromInput(e.target.value));
              }}
              className={field}
            />
            {times.end >= MINUTES_PER_DAY && (
              <span
                title="Ends the next day"
                className="-ml-1.5 whitespace-nowrap text-caption font-semibold text-muted"
              >
                +1 day
              </span>
            )}
            <ClearButton label="Make all-day" onClick={onClearTime} />
          </>
        ) : (
          <>
            <span className="text-subhead text-muted">{day ? 'All day' : 'None'}</span>
            <button
              type="button"
              onClick={() => {
                const start = firstStart(day);
                onTime(start, start + 60);
              }}
              className="rounded-full px-3 py-1 text-footnote font-semibold text-accent hover:bg-accent/10"
            >
              Add time
            </button>
          </>
        )}
      </Row>
      {repeatable && <RepeatRow task={task} onEdit={onEditRepeat} />}
      <Row icon={<Flag size={18} />} label="Priority">
        <PriorityPicker task={task} />
      </Row>
    </div>
  );
}

function TaskForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? '');
  const [rows, setRows] = useState(() => entriesOf(taskTable.all(), task.id));
  const [confirming, setConfirming] = useState(false);
  const [editingRepeat, setEditingRepeat] = useState(false);
  const [timeScope, setTimeScope] = useState<Scope | null>(null);
  const [pendingTime, setPendingTime] = useState<((scope: Scope) => void) | null>(null);
  const done = task.status === 'done';
  const recurring = !!task.series_id;
  const repeatable =
    recurring ||
    ((task.type === 'task' || task.type === 'time_block') && !rows.some((r) => r.title.trim()));

  const saveTitle = () => {
    const next = title.trim();
    if (next && next !== task.title) updateAllDays(task, { title: next });
  };
  const saveNotes = () => {
    const next = notes.trim() ? notes : null;
    if (next !== (task.notes ?? null)) updateAllDays(task, { notes: next });
  };
  const close = () => {
    saveTitle();
    saveNotes();
    const current = getTask(task.id);
    if (current?.series_id) {
      if (!current.title.trim()) deleteAllDays(current);
    } else {
      saveEntries(task.id, rows);
      if (!current?.title.trim()) deleteTask(task.id);
    }
    onClose();
  };

  const inScope = (apply: (scope: Scope) => void) => {
    if (!recurring) apply('this');
    else if (timeScope) apply(timeScope);
    else setPendingTime(() => apply);
  };
  const setTime = (start: number, end: number) =>
    inScope((scope) => {
      const current = getTask(task.id);
      if (!current) return;
      if (scope === 'all') setAllDaysTime(current, start, end);
      else setTaskTime(task.id, start, end);
    });
  const clearTime = () =>
    inScope((scope) => {
      const current = getTask(task.id);
      if (!current) return;
      if (scope === 'all') clearAllDaysTime(current);
      else clearTaskTime(task.id);
    });
  const editRepeat = () => {
    saveTitle();
    saveNotes();
    setEditingRepeat(true);
  };

  if (pendingTime) {
    const choose = (scope: Scope) => () => {
      setTimeScope(scope);
      pendingTime(scope);
    };
    return (
      <ChoiceDialog
        title="Change a repeating task"
        message="Change the time of just this day, or of every day?"
        choices={[
          { label: 'This day', onSelect: choose('this') },
          { label: 'All days', onSelect: choose('all') },
        ]}
        onClose={() => setPendingTime(null)}
      />
    );
  }

  if (editingRepeat) {
    return <RepeatEditor task={task} onClose={() => setEditingRepeat(false)} />;
  }

  if (confirming && recurring) {
    return (
      <ChoiceDialog
        title="Delete repeating task?"
        message={
          <>
            Delete just this day of{' '}
            <span className="font-semibold text-ink">{task.title || 'this task'}</span>, or every
            day? This can’t be undone.
          </>
        }
        choices={[
          {
            label: 'Delete this day',
            danger: true,
            onSelect: () => {
              deleteThisDay(task.id);
              onClose();
            },
          },
          {
            label: 'Delete all days',
            danger: true,
            onSelect: () => {
              deleteAllDays(task);
              onClose();
            },
          },
        ]}
        onClose={() => setConfirming(false)}
      />
    );
  }

  if (confirming) {
    return (
      <ConfirmDialog
        title={`Delete ${task.type === 'list' ? 'list' : 'task'}?`}
        message={
          <>
            <span className="font-semibold text-ink">{task.title || 'This task'}</span>
            {rows.length ? ' and its subtasks' : ''} will be deleted. This can’t be undone.
          </>
        }
        confirmLabel="Delete"
        onConfirm={() => {
          deleteTask(task.id);
          onClose();
        }}
        onClose={() => setConfirming(false)}
      />
    );
  }

  return (
    <Modal label="Edit task" onClose={close} className="max-w-lg">
      <div className="flex items-start gap-3">
        <span className="pt-1.5">
          <Check
            size={22}
            done={done}
            onToggle={() => toggleDone(task.id)}
            label={`Mark "${task.title}" done`}
          />
        </span>
        <input
          autoFocus={!task.title}
          value={title}
          placeholder="New task"
          aria-label="Title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={saveTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          className={`min-w-0 flex-1 bg-transparent font-rounded text-title2 font-bold outline-none placeholder:text-subtle ${
            done ? 'text-muted line-through' : 'text-ink'
          }`}
        />
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          className="rounded-full p-1.5 text-muted hover:bg-app hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>

      {!recurring && (
        <div className="mt-3 pl-[34px]">
          <Subtasks task={task} rows={rows} onChange={setRows} />
        </div>
      )}

      <div className="mt-5 space-y-4">
        <WhenCard
          task={task}
          repeatable={repeatable}
          onTime={setTime}
          onClearTime={clearTime}
          onEditRepeat={editRepeat}
        />
        <textarea
          value={notes}
          rows={4}
          placeholder="Notes"
          aria-label="Notes"
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          className="w-full resize-none rounded-2xl bg-app px-4 py-3 text-subhead text-ink outline-none placeholder:text-subtle focus:ring-2 focus:ring-accent/40"
        />
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="rounded-full px-3 py-1.5 text-footnote font-semibold text-danger hover:bg-danger/10"
        >
          Delete
        </button>
        <button
          type="button"
          onClick={close}
          className="rounded-full bg-accent px-5 py-2 text-subhead font-semibold text-on-accent hover:bg-accent/90"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}

export function TaskDialog({ id, onClose }: { id: string; onClose: () => void }) {
  useTasks();
  const task = getTask(id);
  useEffect(() => {
    if (!task) onClose();
  }, [task, onClose]);
  if (!task) return null;
  return <TaskForm task={task} onClose={onClose} />;
}
