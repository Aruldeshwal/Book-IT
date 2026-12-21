import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from '../app';
import Experience from '../models/ExperienceModel';
import Booking from '../models/BookingModel';

const startTestServer = async () => {
    const app = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
        throw new Error('Unexpected server address');
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;
    return { server, baseUrl };
};

test('GET /api/health returns 503 degraded when DB is disconnected', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 503);
    const body = (await res.json()) as { status: string; dbReadyState: number };
    assert.equal(body.status, 'degraded');
    assert.equal(body.dbReadyState, 0);
});

test('GET /api/unknown returns 404 JSON and malformed JSON returns 400 JSON', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const notFound = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(notFound.status, 404);
    const notFoundJson = (await notFound.json()) as { message: string };
    assert.equal(notFoundJson.message, 'API route not found.');

    const badJson = await fetch(`${baseUrl}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"broken":',
    });
    assert.equal(badJson.status, 400);
});

test('POST /api/promo/validate validates codes, types, and prices', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const validRes = await fetch(`${baseUrl}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: ' save10 ', originalPrice: 1000 }),
    });
    assert.equal(validRes.status, 200);
    const validJson = (await validRes.json()) as { isValid: boolean; discountAmount: number; finalPrice: number };
    assert.equal(validJson.isValid, true);
    assert.equal(validJson.discountAmount, 100);
    assert.equal(validJson.finalPrice, 900);

    const nonStringRes = await fetch(`${baseUrl}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 123, originalPrice: 1000 }),
    });
    assert.equal(nonStringRes.status, 400);

    const unknownRes = await fetch(`${baseUrl}/api/promo/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'UNKNOWN', originalPrice: 1000 }),
    });
    assert.equal(unknownRes.status, 404);
});

test('GET /api/experiences supports pagination, filtering, and ID validation', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const badId = await fetch(`${baseUrl}/api/experiences/not-an-object-id`);
    assert.equal(badId.status, 400);

    const sampleItems = [{ _id: '65f000000000000000000001', title: 'Kayaking', price: 999, location: 'Udupi' }];
    t.mock.method(Experience, 'find', () => ({
        select: () => ({
            sort: () => ({
                skip: () => ({
                    limit: () => ({
                        lean: async () => sampleItems,
                    }),
                }),
            }),
        }),
    }));
    t.mock.method(Experience, 'countDocuments', async () => 1);
    t.mock.method(Experience, 'distinct', async () => ['Udupi', 'Coorg']);

    const paginatedRes = await fetch(`${baseUrl}/api/experiences?paginated=true&page=1&limit=4&sort=price_asc`);
    assert.equal(paginatedRes.status, 200);
    const body = (await paginatedRes.json()) as { items: unknown[]; total: number; locations: string[] };
    assert.equal(body.total, 1);
    assert.equal(body.items.length, 1);
    assert.deepEqual(body.locations, ['Coorg', 'Udupi']);
});

test('POST /api/bookings enforces server pricing, idempotency, and atomic capacity', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const expId = new mongoose.Types.ObjectId();
    const slotId = new mongoose.Types.ObjectId();
    const futureDate = new Date(Date.now() + 5 * 86400_000);

    const mockExperience = {
        _id: expId,
        price: 1000,
        slots: [
            {
                _id: slotId,
                date: futureDate,
                time: '09:00 AM',
                capacity: 5,
                bookedCount: 1,
                isAvailable: true,
            },
        ],
    };

    let createdDoc: Record<string, unknown> | null = null;
    t.mock.method(Booking, 'findOne', async (query: { idempotencyKey?: string }) => {
        if (query.idempotencyKey === 'existing-key') {
            return { _id: '65f000000000000000000099', finalPrice: 1060 };
        }
        return null;
    });
    t.mock.method(Experience, 'findById', async () => mockExperience);
    t.mock.method(Experience, 'findOneAndUpdate', async () => ({
        ...mockExperience,
        slots: [{ ...mockExperience.slots[0], bookedCount: 3 }],
    }));
    t.mock.method(Experience, 'updateOne', async () => ({ modifiedCount: 1 }));
    t.mock.method(Booking, 'create', async (doc: Record<string, unknown>) => {
        createdDoc = doc;
        return { _id: '65f000000000000000000010', finalPrice: doc.finalPrice };
    });

    // 1. Idempotent replay returns existing booking without creating a new one
    const replayRes = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'existing-key',
        },
        body: JSON.stringify({
            experienceId: String(expId),
            slotDate: futureDate.toISOString(),
            slotTime: '09:00 AM',
            userName: 'Alice',
            userEmail: 'alice@example.com',
            quantity: 2,
        }),
    });
    assert.equal(replayRes.status, 200);
    const replayJson = (await replayRes.json()) as { deduplicated: boolean; bookingId: string };
    assert.equal(replayJson.deduplicated, true);
    assert.equal(replayJson.bookingId, '65f000000000000000000099');

    // 2. Client tries to tamper finalPrice=0, server computes 2*1000 + 6% tax - FLAT100 = 2020
    const bookRes = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'new-key',
        },
        body: JSON.stringify({
            experienceId: String(expId),
            slotDate: futureDate.toISOString(),
            slotTime: '09:00 AM',
            userName: 'Alice Smith',
            userEmail: 'ALICE@example.com',
            finalPrice: 0,
            promoCodeUsed: 'FLAT100',
            quantity: 2,
        }),
    });
    assert.equal(bookRes.status, 201);
    const bookJson = (await bookRes.json()) as { finalPrice: number };
    assert.equal(bookJson.finalPrice, 2020);
    assert.ok(createdDoc);
    assert.equal((createdDoc as Record<string, unknown>).quantity, 2);
    assert.equal((createdDoc as Record<string, unknown>).userEmail, 'alice@example.com');
    assert.equal((createdDoc as Record<string, unknown>).promoCodeUsed, 'FLAT100');
});

test('PATCH /api/bookings/:id/cancel transitions confirmed booking and releases capacity', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const bookingId = new mongoose.Types.ObjectId();
    const expId = new mongoose.Types.ObjectId();
    const slotId = new mongoose.Types.ObjectId();
    const futureDate = new Date(Date.now() + 5 * 86400_000);

    t.mock.method(Booking, 'findById', async () => ({
        _id: bookingId,
        experienceId: expId,
        slotDate: futureDate,
        slotTime: '09:00 AM',
        quantity: 2,
        status: 'confirmed',
        isConfirmed: true,
    }));

    t.mock.method(Booking, 'findOneAndUpdate', async () => ({
        _id: bookingId,
        experienceId: expId,
        slotDate: futureDate,
        slotTime: '09:00 AM',
        quantity: 2,
        status: 'cancelled',
        isConfirmed: false,
    }));

    t.mock.method(Experience, 'findById', async () => ({
        _id: expId,
        slots: [{ _id: slotId, date: futureDate, time: '09:00 AM', bookedCount: 3, capacity: 5 }],
    }));

    let releasedFilter: unknown = null;
    let releasedUpdate: unknown = null;
    t.mock.method(Experience, 'updateOne', async (filter: unknown, update: unknown) => {
        releasedFilter = filter;
        releasedUpdate = update;
        return { modifiedCount: 1 };
    });

    const res = await fetch(`${baseUrl}/api/bookings/${String(bookingId)}/cancel`, {
        method: 'PATCH',
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as { status: string };
    assert.equal(json.status, 'cancelled');
    assert.ok(releasedFilter);
    assert.deepEqual(releasedUpdate, {
        $inc: { 'slots.$.bookedCount': -2 },
        $set: { 'slots.$.isAvailable': true },
    });
});

test('GET /api/bookings/:id and GET /api/bookings?email=... validate inputs and return bookings', async (t) => {
    const { server, baseUrl } = await startTestServer();
    t.after(() => server.close());

    const invalidId = await fetch(`${baseUrl}/api/bookings/bad-id`);
    assert.equal(invalidId.status, 400);

    const invalidEmail = await fetch(`${baseUrl}/api/bookings?email=not-an-email`);
    assert.equal(invalidEmail.status, 400);

    const bookingId = new mongoose.Types.ObjectId();
    const sampleBooking = { _id: String(bookingId), userEmail: 'test@example.com', status: 'confirmed' };

    t.mock.method(Booking, 'findById', () => ({
        populate: () => ({
            lean: async () => sampleBooking,
        }),
    }));

    t.mock.method(Booking, 'find', () => ({
        populate: () => ({
            sort: () => ({
                lean: async () => [sampleBooking],
            }),
        }),
    }));

    const byId = await fetch(`${baseUrl}/api/bookings/${String(bookingId)}`);
    assert.equal(byId.status, 200);
    const byIdJson = (await byId.json()) as { _id: string };
    assert.equal(byIdJson._id, String(bookingId));

    const byEmail = await fetch(`${baseUrl}/api/bookings?email=TEST@example.com`);
    assert.equal(byEmail.status, 200);
    const byEmailJson = (await byEmail.json()) as unknown[];
    assert.equal(byEmailJson.length, 1);
});
