export const TAX_RATE = 0.06;
const IST_OFFSET_MS = 330 * 60 * 1000; // GMT+05:30

export const FALLBACK_IMAGE_URL =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'%3E%3Crect width='640' height='360' fill='%23FEF7DC'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2392400E' font-family='Arial, sans-serif' font-size='20'%3EImage unavailable%3C/text%3E%3C/svg%3E";

export const roundCurrency = (amount: number): number => {
    return Math.round(amount * 100) / 100;
};

export const formatCurrency = (amount: number, decimals = 0): string => {
    return `₹${amount.toFixed(decimals)}`;
};

export const toUtcDateKey = (value: string | Date): string => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    return date.toISOString().split('T')[0];
};

export const getTodayIstDateKey = (now: Date = new Date()): string => {
    const istDate = new Date(now.getTime() + IST_OFFSET_MS);
    return istDate.toISOString().split('T')[0];
};

export const formatUtcDateShort = (dateKey: string): string => {
    const parsed = new Date(`${dateKey}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
        return dateKey;
    }
    return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
};

export const formatUtcDateParts = (dateKey: string): { weekday: string; monthDay: string } => {
    const parsed = new Date(`${dateKey}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) {
        return { weekday: '', monthDay: dateKey };
    }
    const weekday = parsed.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const monthDay = parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
    return { weekday, monthDay };
};

export const formatUtcDateDisplay = (value: string | Date): string => {
    const dateKey = toUtcDateKey(value);
    if (!dateKey) {
        return '';
    }
    const parsed = new Date(`${dateKey}T00:00:00.000Z`);
    return parsed.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    });
};

export const parseTimeToMinutes = (timeStr: string): number => {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) {
        return Number.MAX_SAFE_INTEGER;
    }
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3].toUpperCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
        return Number.MAX_SAFE_INTEGER;
    }
    if (meridiem === 'PM' && hours !== 12) {
        hours += 12;
    } else if (meridiem === 'AM' && hours === 12) {
        hours = 0;
    }
    return hours * 60 + minutes;
};

export const getSlotStartUtcMs = (slotDate: string | Date, slotTime: string): number | null => {
    const dateKey = toUtcDateKey(slotDate);
    const timeMinutes = parseTimeToMinutes(slotTime);
    if (!dateKey || timeMinutes === Number.MAX_SAFE_INTEGER) {
        return null;
    }

    const [year, month, day] = dateKey.split('-').map(Number);
    const hours = Math.floor(timeMinutes / 60);
    const minutes = timeMinutes % 60;
    return Date.UTC(year, month - 1, day, hours, minutes) - IST_OFFSET_MS;
};

export const isSlotInPast = (
    slotDate: string | Date,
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

export const generateIdempotencyKey = (): string => {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
        return globalThis.crypto.randomUUID();
    }
    return `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};
