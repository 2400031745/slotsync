/**
 * RFC 5545 .ics calendar export helper for confirmed SlotSync reservations.
 * Converts campus IST wall-clock date/time (+05:30) cleanly into UTC DTSTART/DTEND
 * so Apple Calendar, Google Calendar, and Outlook import exact instants worldwide.
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toUtcIcsStamp(dateObj) {
  return (
    dateObj.getUTCFullYear() +
    pad2(dateObj.getUTCMonth() + 1) +
    pad2(dateObj.getUTCDate()) +
    'T' +
    pad2(dateObj.getUTCHours()) +
    pad2(dateObj.getUTCMinutes()) +
    pad2(dateObj.getUTCSeconds()) +
    'Z'
  );
}

function parseIstDate(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const hhmmss = timeStr.length === 5 ? `${timeStr}:00` : timeStr.slice(0, 8);
  const ms = Date.parse(`${dateStr}T${hhmmss}+05:30`);
  return Number.isNaN(ms) ? null : new Date(ms);
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function buildBookingIcs(booking) {
  if (!booking) return '';
  const start = parseIstDate(booking.bookingDate, booking.startTime);
  const end = parseIstDate(booking.bookingDate, booking.endTime);
  if (!start || !end) return '';

  const now = new Date();
  const status = booking.status === 'CANCELLED' || booking.status === 'REJECTED'
    ? 'CANCELLED'
    : 'CONFIRMED';

  const location = [booking.building, booking.roomNumber, 'KL University, Vaddeswaram']
    .filter(Boolean)
    .join(', ');

  const descriptionLines = [
    `SlotSync Reference: ${booking.bookingReference}`,
    `Resource: ${booking.resourceName} (${booking.resourceCode || ''})`,
    `Purpose: ${booking.purpose || 'Campus reservation'}`,
    `Seats Reserved: ${booking.seatsReserved || 1}`,
    'Check-in opens 15 minutes before start (IST).',
  ];

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SlotSync KL University//Campus Booking Platform//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.bookingReference || booking.id}@slotsync.klu.edu`,
    `DTSTAMP:${toUtcIcsStamp(now)}`,
    `DTSTART:${toUtcIcsStamp(start)}`,
    `DTEND:${toUtcIcsStamp(end)}`,
    `SUMMARY:${escapeIcsText(`SlotSync: ${booking.resourceName}`)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    `STATUS:${status}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadBookingIcs(booking) {
  const ics = buildBookingIcs(booking);
  if (!ics) return false;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `slotsync-${(booking.bookingReference || 'booking').toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export function generateIdempotencyKey(prefix = 'ss') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
