import test from 'node:test';
import assert from 'node:assert/strict';
import {
    formatCurrency,
    formatUtcDateDisplay,
    formatUtcDateParts,
    formatUtcDateShort,
    generateIdempotencyKey,
    getSlotStartUtcMs,
    isSlotInPast,
    parseTimeToMinutes,
    roundCurrency,
    toUtcDateKey,
} from './formatters.ts';

test('formatCurrency formats INR consistently', () => {
    assert.equal(formatCurrency(999), '₹999');
    assert.equal(formatCurrency(1058.94, 2), '₹1058.94');
    assert.equal(roundCurrency(59.944), 59.94);
});

test('toUtcDateKey and formatUtcDateShort do not shift across timezones', () => {
    assert.equal(toUtcDateKey('2026-12-25T00:00:00.000Z'), '2026-12-25');
    assert.equal(toUtcDateKey('invalid'), '');
    assert.match(formatUtcDateShort('2026-12-25'), /Dec\s+25|25\s+Dec/);
});

test('parseTimeToMinutes sorts 12-hour times chronologically', () => {
    const times = ['02:00 PM', '10:00 AM', '04:00 AM', '12:00 PM', '12:00 AM'];
    const sorted = [...times].sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));
    assert.deepEqual(sorted, ['12:00 AM', '04:00 AM', '10:00 AM', '12:00 PM', '02:00 PM']);
});

test('isSlotInPast checks IST slot start time and generateIdempotencyKey yields unique keys', () => {
    const slotMs = getSlotStartUtcMs('2026-12-21T00:00:00.000Z', '07:00 AM');
    assert.equal(slotMs, Date.UTC(2026, 11, 21, 1, 30, 0));

    assert.equal(isSlotInPast('2026-12-21T00:00:00.000Z', '07:00 AM', new Date(Date.UTC(2026, 11, 21, 1, 29, 0))), false);
    assert.equal(isSlotInPast('2026-12-21T00:00:00.000Z', '07:00 AM', new Date(Date.UTC(2026, 11, 21, 1, 31, 0))), true);

    const k1 = generateIdempotencyKey();
    const k2 = generateIdempotencyKey();
    assert.ok(k1.length > 0 && k2.length > 0 && k1 !== k2);

    const parts = formatUtcDateParts('2026-12-24');
    assert.equal(parts.weekday, 'Thu');
    assert.equal(parts.monthDay, 'Dec 24');
    assert.equal(formatUtcDateDisplay('2026-12-24T00:00:00.000Z'), 'Thu, Dec 24, 2026');
});
