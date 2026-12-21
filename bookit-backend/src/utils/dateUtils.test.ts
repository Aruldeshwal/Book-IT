import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getFutureUtcDate,
    getSlotStartUtcMs,
    isSlotInPast,
    parseTimeToMinutes,
    toUtcDateKey,
} from './dateUtils';

test('toUtcDateKey parses valid dates and rejects invalid ones', () => {
    assert.equal(toUtcDateKey('2026-12-25T00:00:00.000Z'), '2026-12-25');
    assert.equal(toUtcDateKey('2026-12-25'), '2026-12-25');
    assert.equal(toUtcDateKey('not-a-date'), null);
});

test('getFutureUtcDate returns UTC midnight N days ahead', () => {
    const d = getFutureUtcDate(3);
    assert.equal(d.getUTCHours(), 0);
    assert.equal(d.getUTCMinutes(), 0);
    assert.equal(d.getUTCSeconds(), 0);
});

test('parseTimeToMinutes parses 12-hour times accurately', () => {
    assert.equal(parseTimeToMinutes('12:00 AM'), 0);
    assert.equal(parseTimeToMinutes('07:30 AM'), 450);
    assert.equal(parseTimeToMinutes('12:00 PM'), 720);
    assert.equal(parseTimeToMinutes('04:30 PM'), 990);
    assert.equal(parseTimeToMinutes('25:00 PM'), null);
});

test('isSlotInPast checks IST slot time against current UTC timestamp', () => {
    // 2026-12-21 07:00 AM IST === 2026-12-21 01:30:00 UTC
    const slotMs = getSlotStartUtcMs('2026-12-21T00:00:00.000Z', '07:00 AM');
    assert.equal(slotMs, Date.UTC(2026, 11, 21, 1, 30, 0));

    const beforeSlot = new Date(Date.UTC(2026, 11, 21, 1, 29, 0));
    const afterSlot = new Date(Date.UTC(2026, 11, 21, 1, 31, 0));
    assert.equal(isSlotInPast('2026-12-21T00:00:00.000Z', '07:00 AM', beforeSlot), false);
    assert.equal(isSlotInPast('2026-12-21T00:00:00.000Z', '07:00 AM', afterSlot), true);
});
