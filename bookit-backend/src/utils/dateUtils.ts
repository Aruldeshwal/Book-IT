const IST_OFFSET_MS = 330 * 60 * 1000; // GMT+05:30

/**
 * Formats a Date or valid date string as YYYY-MM-DD in UTC.
 * Returns null if the input cannot be parsed as a valid date.
 */
export const toUtcDateKey = (value: Date | string): string | null => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return null;
    }
    return date.toISOString().split('T')[0];
};

/**
 * Returns today's date in YYYY-MM-DD (IST, GMT+05:30).
 */
export const getTodayIstDateKey = (now: Date = new Date()): string => {
    const istDate = new Date(now.getTime() + IST_OFFSET_MS);
    return istDate.toISOString().split('T')[0];
};

/**
 * Creates a Date set to UTC midnight representing N calendar days from today in IST.
 */
export const getFutureUtcDate = (daysFromToday: number, now: Date = new Date()): Date => {
    const istNow = new Date(now.getTime() + IST_OFFSET_MS);
    return new Date(
        Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + daysFromToday)
    );
};

/**
 * Parses a 12-hour time string (e.g., "07:00 AM", "04:30 PM") to minutes since midnight.
 * Returns null for invalid formats.
 */
export const parseTimeToMinutes = (timeStr: string): number | null => {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) {
        return null;
    }
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3].toUpperCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
        return null;
    }
    if (meridiem === 'PM' && hours !== 12) {
        hours += 12;
    } else if (meridiem === 'AM' && hours === 12) {
        hours = 0;
    }
    return hours * 60 + minutes;
};

/**
 * Computes the UTC epoch milliseconds for a slot date (YYYY-MM-DD) and IST time string.
 * Returns null if either input is invalid.
 */
export const getSlotStartUtcMs = (slotDate: Date | string, slotTime: string): number | null => {
    const dateKey = toUtcDateKey(slotDate);
    const timeMinutes = parseTimeToMinutes(slotTime);
    if (!dateKey || timeMinutes === null) {
        return null;
    }

    const [year, month, day] = dateKey.split('-').map(Number);
    const hours = Math.floor(timeMinutes / 60);
    const minutes = timeMinutes % 60;
    return Date.UTC(year, month - 1, day, hours, minutes) - IST_OFFSET_MS;
};

/**
 * Returns true if the slot start time (interpreted in IST) is at or before `now`.
 * Falls back to date-only IST comparison if the time string cannot be parsed.
 */
export const isSlotInPast = (
    slotDate: Date | string,
    slotTime: string,
    now: Date = new Date()
): boolean => {
    const slotStartMs = getSlotStartUtcMs(slotDate, slotTime);
    if (slotStartMs !== null) {
        return slotStartMs <= now.getTime();
    }
    const dateKey = toUtcDateKey(slotDate);
    if (!dateKey) {
        return true;
    }
    return dateKey < getTodayIstDateKey(now);
};
