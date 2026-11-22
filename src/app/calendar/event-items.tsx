import type { CSSProperties, ReactNode } from 'react';

import { formatTime } from '@/lib/time';

import type { EventItem, TimedEvent } from './events';
import { MIN_BLOCK_MIN, PX_PER_MIN } from './grid';

const NEUTRAL = 'rgb(var(--color-muted))';

export const eventColor = (color: string | null) => color ?? NEUTRAL;

function EventTint({ item, children }: { item: EventItem; children: ReactNode }) {
  const color = eventColor(item.color);
  const fill: CSSProperties = {
    background: `color-mix(in srgb, ${color} ${item.tentative ? 8 : 15}%, transparent)`,
  };
  return (
    <div className="h-full rounded-lg bg-card">
      <div className="flex h-full overflow-hidden rounded-lg" style={fill}>
        <div
          className="w-1 shrink-0"
          style={{ background: color, opacity: item.tentative ? 0.5 : 1 }}
        />
        {children}
      </div>
    </div>
  );
}

function EventButton({
  item,
  onOpen,
  className,
  style,
  children,
}: {
  item: EventItem;
  onOpen: (id: string) => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={item.title ? `${item.title} · ${item.label}` : item.label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item.id);
      }}
      className={`select-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${className}`}
      style={style}
    >
      <EventTint item={item}>{children}</EventTint>
    </button>
  );
}

const titleOf = (item: EventItem) => item.title || '(No title)';

export function EventBlock({
  item,
  column,
  columns,
  onOpen,
}: {
  item: TimedEvent;
  column: number;
  columns: number;
  onOpen: (id: string) => void;
}) {
  const height = Math.max(item.endMin - item.startMin, MIN_BLOCK_MIN) * PX_PER_MIN;
  const compact = height < 40;
  return (
    <EventButton
      item={item}
      onOpen={onOpen}
      className="absolute block cursor-pointer rounded-lg pb-0.5 pr-0.5"
      style={{
        top: item.startMin * PX_PER_MIN,
        height,
        left: `${(column / columns) * 100}%`,
        width: `${100 / columns}%`,
      }}
    >
      <div
        className={`flex min-w-0 flex-1 flex-col pl-2 pr-1.5 ${compact ? 'justify-center' : 'py-1'}`}
      >
        <div className="flex h-[18px] min-w-0 items-center">
          <span className="min-w-0 truncate text-footnote font-semibold text-ink">
            {titleOf(item)}
          </span>
          {compact && (
            <span className="ml-1.5 shrink-0 text-footnote tabular-nums text-muted">
              {formatTime(item.startMin)}
            </span>
          )}
        </div>
        {!compact && <p className="truncate text-caption tabular-nums text-muted">{item.label}</p>}
      </div>
    </EventButton>
  );
}

export function EventChip({ item, onOpen }: { item: EventItem; onOpen: (id: string) => void }) {
  return (
    <EventButton
      item={item}
      onOpen={onOpen}
      className="block h-8 w-full shrink-0 cursor-pointer rounded-lg"
    >
      <div className="flex min-w-0 flex-1 items-center pl-2 pr-1.5">
        <span className="min-w-0 truncate text-footnote font-semibold text-ink">
          {titleOf(item)}
        </span>
      </div>
    </EventButton>
  );
}
