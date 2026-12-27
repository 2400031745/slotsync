import { buildBookingIcs, generateIdempotencyKey } from './calendarIcs';

describe('calendarIcs utilities', () => {
  test('builds valid RFC 5545 .ics converting IST (+05:30) to exact UTC', () => {
    const ics = buildBookingIcs({
      id: 42,
      bookingReference: 'SYN-ABCD1234',
      resourceName: 'CODE · AI Lab, C-Block',
      resourceCode: 'LAB-CODE-C401',
      building: 'C-Block',
      roomNumber: 'C-401',
      bookingDate: '2027-01-15',
      startTime: '10:00:00',
      endTime: '11:30:00',
      purpose: 'Sprint; Demo\nLine 2',
      seatsReserved: 2,
      status: 'CONFIRMED',
    });

    expect(ics).toContain('BEGIN:VCALENDAR');
    // 10:00 IST = 04:30 UTC; 11:30 IST = 06:00 UTC
    expect(ics).toContain('DTSTART:20270115T043000Z');
    expect(ics).toContain('DTEND:20270115T060000Z');
    expect(ics).toContain('UID:SYN-ABCD1234@slotsync.klu.edu');
    expect(ics).toContain('STATUS:CONFIRMED');
    expect(ics).toContain('SUMMARY:SlotSync: CODE · AI Lab\\, C-Block');
    expect(ics).toContain('Sprint\\; Demo\\nLine 2');
    expect(ics).toContain('END:VCALENDAR');
  });

  test('marks cancelled bookings as STATUS:CANCELLED', () => {
    const ics = buildBookingIcs({
      bookingReference: 'SYN-CANCEL01',
      resourceName: 'Rose Hall',
      bookingDate: '2027-01-15',
      startTime: '14:00:00',
      endTime: '15:00:00',
      status: 'CANCELLED',
    });
    expect(ics).toContain('STATUS:CANCELLED');
  });

  test('generates unique prefixed idempotency keys', () => {
    const a = generateIdempotencyKey('bk');
    const b = generateIdempotencyKey('bk');
    expect(a.startsWith('bk-')).toBe(true);
    expect(a).not.toBe(b);
  });
});
