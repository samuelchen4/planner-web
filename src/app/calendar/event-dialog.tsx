import { AlignLeft, CalendarDays, Clock, ExternalLink, MapPin, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

import { useCalendarAccounts, useCalendars, useExternalEvents } from '@/db/tables';
import { providerName } from '@/lib/integrations';

import { Modal } from '../ui';
import { eventColor } from './event-items';
import { eventWhen, safeColor } from './events';

function plainText(html: string): string {
  if (!/<[a-z][\s\S]*>/i.test(html)) return html.trim();
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n');
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

function Row({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="pt-0.5 text-muted">{icon}</span>
      <div className="min-w-0 flex-1 text-subhead text-ink">{children}</div>
    </div>
  );
}

export function EventDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const event = useExternalEvents().find((e) => e.id === id);
  const calendar = useCalendars().find((c) => c.id === event?.calendar_id);
  const account = useCalendarAccounts().find((a) => a.id === event?.account_id);

  useEffect(() => {
    if (!event) onClose();
  }, [event, onClose]);
  if (!event) return null;

  const notes = event.description ? plainText(event.description) : '';
  const color = eventColor(safeColor(calendar?.color));
  const link = event.web_link && /^https:\/\//i.test(event.web_link) ? event.web_link : null;
  const linkLabel = `Open in ${providerName(event.provider, 'calendar')}`;

  return (
    <Modal label="Event details" onClose={onClose} className="max-w-lg">
      <div className="flex items-start gap-3">
        <span className="mt-2.5 h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: color }} />
        <h2 className="min-w-0 flex-1 break-words font-rounded text-title2 font-bold text-ink">
          {event.title || '(No title)'}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-full p-1.5 text-muted hover:bg-app hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>
      {event.status === 'tentative' && (
        <p className="mt-1 pl-[26px] text-footnote text-muted">Tentative</p>
      )}

      <div className="mt-5 divide-y divide-border rounded-2xl bg-app">
        <Row icon={<Clock size={18} />}>
          <span className="tabular-nums">{eventWhen(event)}</span>
        </Row>
        {event.location?.trim() && (
          <Row icon={<MapPin size={18} />}>
            <span className="break-words">{event.location}</span>
          </Row>
        )}
        {notes && (
          <Row icon={<AlignLeft size={18} />}>
            <p className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words">{notes}</p>
          </Row>
        )}
        <Row icon={<CalendarDays size={18} />}>
          <p className="truncate">{calendar?.name || 'Calendar'}</p>
          {account && <p className="truncate text-footnote text-muted">{account.email}</p>}
        </Row>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-footnote font-semibold text-accent hover:bg-accent/10"
          >
            {linkLabel}
            <ExternalLink size={14} />
          </a>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-accent px-5 py-2 text-subhead font-semibold text-on-accent hover:bg-accent/90"
        >
          Done
        </button>
      </div>
    </Modal>
  );
}
