import type { FleetEvent } from './mockData.ts';

export function historyCsv(events: FleetEvent[]) {
  const quote = (value: string) => {
    const text = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return (
    '\ufeff' +
    [
      ['Hora', 'Vehículo', 'Evento', 'Detalle'],
      ...events.map((event) => [event.time, event.vehicle, event.title, event.detail]),
    ]
      .map((row) => row.map(quote).join(','))
      .join('\r\n')
  );
}
