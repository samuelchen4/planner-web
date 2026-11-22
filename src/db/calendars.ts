import { calendarTable } from './tables';

export function setCalendarSelected(id: string, selected: boolean) {
  if (calendarTable.get(id)?.is_selected === selected) return;
  calendarTable.update(id, { is_selected: selected });
}
