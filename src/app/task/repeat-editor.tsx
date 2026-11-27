import { useState } from 'react';

import { getTask } from '@/db/occurrences';
import { makeRecurring, recurrenceOf, setRecurrence, stopRecurring } from '@/db/recurring';
import type { Task } from '@/db/schema';
import { taskDay } from '@/db/tasks';
import {
  describeRecurrence,
  presetRecurrence,
  type Recurrence,
  type RepeatFreq,
} from '@/lib/recurrence';
import { dateKey, parseDateKey } from '@/lib/time';

import { Modal } from '../ui';

type Option = RepeatFreq | 'custom';

const OPTIONS: { value: Option; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom' },
];

const UNITS: { value: RepeatFreq; label: string }[] = [
  { value: 'daily', label: 'days' },
  { value: 'weekly', label: 'weeks' },
  { value: 'monthly', label: 'months' },
];

const WEEKDAYS = [
  { letter: 'S', name: 'Sunday' },
  { letter: 'M', name: 'Monday' },
  { letter: 'T', name: 'Tuesday' },
  { letter: 'W', name: 'Wednesday' },
  { letter: 'T', name: 'Thursday' },
  { letter: 'F', name: 'Friday' },
  { letter: 'S', name: 'Saturday' },
];

const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

const field =
  'rounded-lg bg-card px-2.5 py-1.5 text-subhead tabular-nums text-ink outline-none [color-scheme:light] focus:ring-2 focus:ring-accent/40 dark:[color-scheme:dark]';

function toggle(values: number[], value: number): number[] {
  if (!values.includes(value)) return [...values, value].sort((a, b) => a - b);
  return values.length > 1 ? values.filter((v) => v !== value) : values;
}

function initialState(task: Task) {
  const current = recurrenceOf(task);
  const start = current?.start ?? taskDay(task) ?? dateKey(new Date());
  const rule = current?.rule ?? presetRecurrence('daily', start);
  return {
    start,
    repeating: !!current,
    option: (rule.interval > 1 ? 'custom' : rule.freq) as Option,
    unit: rule.freq,
    interval: String(rule.interval),
    weekdays: rule.weekdays.length ? rule.weekdays : [parseDateKey(start).getDay()],
    monthDays: rule.monthDays.length ? rule.monthDays : [Number(start.slice(8, 10))],
    until: rule.until,
  };
}

function Segments<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex rounded-full bg-border/70 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-full px-3 py-1 text-footnote font-semibold ${
            value === o.value ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function DayButton({
  label,
  name,
  selected,
  round,
  onClick,
}: {
  label: string;
  name: string;
  selected: boolean;
  round?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={selected}
      onClick={onClick}
      className={`flex h-9 items-center justify-center text-subhead font-semibold tabular-nums ${
        round ? 'w-9 rounded-full' : 'rounded-lg'
      } ${selected ? 'bg-accent text-on-accent' : 'bg-app text-ink hover:bg-border/60'}`}
    >
      {label}
    </button>
  );
}

export function RepeatEditor({ task, onClose }: { task: Task; onClose: () => void }) {
  const [state, setState] = useState(() => initialState(task));
  const { start, repeating, option, unit, weekdays, monthDays, until } = state;
  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }));

  const freq = option === 'custom' ? unit : option;
  const interval = option === 'custom' ? Math.max(1, Math.floor(Number(state.interval)) || 1) : 1;
  const rule: Recurrence = {
    freq,
    interval,
    weekdays: freq === 'weekly' ? weekdays : [],
    monthDays: freq === 'monthly' ? monthDays : [],
    until,
  };
  const validUntil = until === null || until >= start;

  const save = () => {
    const current = getTask(task.id) ?? task;
    if (repeating) setRecurrence(current, rule);
    else makeRecurring(current, rule);
    onClose();
  };

  const stop = () => {
    stopRecurring(getTask(task.id) ?? task);
    onClose();
  };

  return (
    <Modal label="Repeat" onClose={onClose}>
      <p className="text-headline font-semibold text-ink">Repeat</p>

      <div className="mt-4">
        <Segments options={OPTIONS} value={option} onChange={(value) => set({ option: value })} />
      </div>

      {option === 'custom' && (
        <div className="mt-4 flex items-center gap-2 text-subhead text-ink">
          <span>Every</span>
          <input
            type="number"
            min={1}
            max={99}
            aria-label="Interval"
            value={state.interval}
            onChange={(e) => set({ interval: e.target.value })}
            onBlur={() => set({ interval: String(interval) })}
            className={`${field} w-16 bg-app text-center`}
          />
          <div className="flex-1">
            <Segments options={UNITS} value={unit} onChange={(value) => set({ unit: value })} />
          </div>
        </div>
      )}

      {freq === 'weekly' && (
        <div className="mt-4 flex justify-between">
          {WEEKDAYS.map((d, i) => (
            <DayButton
              key={d.name}
              label={d.letter}
              name={d.name}
              round
              selected={weekdays.includes(i)}
              onClick={() => set({ weekdays: toggle(weekdays, i) })}
            />
          ))}
        </div>
      )}

      {freq === 'monthly' && (
        <div className="mt-4">
          <div className="grid grid-cols-7 gap-1">
            {MONTH_DAYS.map((d) => (
              <DayButton
                key={d}
                label={String(d)}
                name={`Day ${d}`}
                selected={monthDays.includes(d)}
                onClick={() => set({ monthDays: toggle(monthDays, d) })}
              />
            ))}
          </div>
          {monthDays.some((d) => d > 28) && (
            <p className="mt-2 text-footnote text-muted">Months without that day are skipped.</p>
          )}
        </div>
      )}

      <div className="mt-5 flex min-h-9 items-center gap-3">
        <span className="text-subhead text-ink">Ends</span>
        <div className="w-44">
          <Segments
            options={[
              { value: 'never', label: 'Never' },
              { value: 'on', label: 'On a date' },
            ]}
            value={until === null ? 'never' : 'on'}
            onChange={(value) => set({ until: value === 'never' ? null : (until ?? start) })}
          />
        </div>
        {until !== null && (
          <input
            type="date"
            aria-label="Ends on"
            min={start}
            value={until}
            onChange={(e) => set({ until: e.target.value || start })}
            className={`${field} bg-app`}
          />
        )}
      </div>

      <p className="mt-5 text-footnote text-muted">
        {validUntil ? describeRecurrence(rule, start) : 'The end date is before the first day.'}
      </p>

      <div className="mt-6 flex items-center justify-between gap-2">
        {repeating ? (
          <button
            type="button"
            onClick={stop}
            className="rounded-full px-3 py-1.5 text-footnote font-semibold text-danger hover:bg-danger/10"
          >
            Don’t repeat
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border px-4 py-1.5 text-subhead font-semibold text-ink hover:bg-app"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!validUntil}
            onClick={save}
            className="rounded-full bg-accent px-5 py-1.5 text-subhead font-semibold text-on-accent hover:bg-accent/90 disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}
