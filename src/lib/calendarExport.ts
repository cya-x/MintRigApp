export interface CalendarInviteInput {
  title: string;
  dateIso: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  location: string;
  description: string;
}

function toLocalDate(dateIso: string, startTime: string, addMinutes = 0): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0);
  dt.setMinutes(dt.getMinutes() + addMinutes);
  return dt;
}

function formatUtcCompact(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${dt.getUTCFullYear()}` +
    `${pad(dt.getUTCMonth() + 1)}` +
    `${pad(dt.getUTCDate())}T` +
    `${pad(dt.getUTCHours())}` +
    `${pad(dt.getUTCMinutes())}` +
    `${pad(dt.getUTCSeconds())}Z`
  );
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Builds a free, zero-OAuth Google Calendar quick-add link that works directly on Android & desktop.
 */
export function buildGoogleCalendarUrl(input: CalendarInviteInput): string {
  const start = toLocalDate(input.dateIso, input.startTime, 0);
  const end = toLocalDate(input.dateIso, input.startTime, input.durationMinutes);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: input.title,
    dates: `${formatUtcCompact(start)}/${formatUtcCompact(end)}`,
    details: input.description,
    location: input.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Triggers download of a standard .ics calendar invite (works with Google Calendar, Apple Calendar, Outlook).
 */
export function downloadIcsInvite(input: CalendarInviteInput, uidSuffix = ''): void {
  const start = toLocalDate(input.dateIso, input.startTime, 0);
  const end = toLocalDate(input.dateIso, input.startTime, input.durationMinutes);
  const uid = `mintrig-${uidSuffix || Date.now()}@local`;
  const nowStamp = formatUtcCompact(new Date());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MintRig//Aerial Prep Training//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${formatUtcCompact(start)}`,
    `DTEND:${formatUtcCompact(end)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'workout';
  a.download = `${safeName}-${input.dateIso}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
