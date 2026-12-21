import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/BookingModel';
import Experience from '../models/ExperienceModel';
import { calculateOrderPricing } from '../utils/pricing';
import { isSlotInPast, toUtcDateKey } from '../utils/dateUtils';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateEmail = (email: string): boolean => {
    return EMAIL_REGEX.test(email.trim().toLowerCase());
};

const isDuplicateKeyError = (err: unknown): boolean => {
    return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000;
};

// GET /api/bookings?email=... - Lookup bookings by email address.
router.get('/', async (req, res) => {
    const emailParam = Array.isArray(req.query.email) ? req.query.email[0] : req.query.email;
    if (typeof emailParam !== 'string' || !validateEmail(emailParam)) {
        return res.status(400).json({ message: 'A valid email query parameter is required.' });
    }

    try {
        const bookings = await Booking.find({ userEmail: emailParam.trim().toLowerCase() })
            .populate('experienceId', 'title location duration image price')
            .sort({ createdAt: -1 })
            .lean();

        return res.json(bookings);
    } catch (error) {
        console.error('Fetch bookings error:', error);
        return res.status(500).json({ message: 'Server error occurred while fetching bookings.' });
    }
});

// GET /api/bookings/:id - Fetch booking details by booking ID.
router.get('/:id', async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid booking ID format.' });
    }

    try {
        const booking = await Booking.findById(id)
            .populate('experienceId', 'title location duration image price')
            .lean();

        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        return res.json(booking);
    } catch (error) {
        console.error('Fetch booking error:', error);
        return res.status(500).json({ message: 'Server error occurred while fetching booking.' });
    }
});

// POST /api/bookings - Validate inputs, enforce idempotency, reserve slot capacity atomically, and create booking.
router.post('/', async (req, res) => {
    const { experienceId, slotDate, slotTime, userName, userEmail, promoCodeUsed, quantity } = req.body ?? {};
    const rawIdempotencyKey = req.get('Idempotency-Key') ?? req.body?.idempotencyKey;

    if (rawIdempotencyKey !== undefined && (typeof rawIdempotencyKey !== 'string' || rawIdempotencyKey.trim().length === 0)) {
        return res.status(400).json({ message: 'Idempotency key must be a non-empty string.' });
    }
    const idempotencyKey = typeof rawIdempotencyKey === 'string' ? rawIdempotencyKey.trim() : undefined;

    if (typeof experienceId !== 'string' || !mongoose.Types.ObjectId.isValid(experienceId)) {
        return res.status(400).json({ message: 'A valid experienceId is required.' });
    }

    const requestedDateKey = typeof slotDate === 'string' || slotDate instanceof Date
        ? toUtcDateKey(slotDate)
        : null;
    if (!requestedDateKey) {
        return res.status(400).json({ message: 'A valid slotDate is required.' });
    }

    if (typeof slotTime !== 'string' || slotTime.trim().length === 0) {
        return res.status(400).json({ message: 'A valid slotTime is required.' });
    }

    if (typeof userName !== 'string' || userName.trim().length < 2) {
        return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    }

    if (typeof userEmail !== 'string' || !validateEmail(userEmail)) {
        return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ message: 'Quantity must be a positive integer.' });
    }

    if (promoCodeUsed !== undefined && typeof promoCodeUsed !== 'string') {
        return res.status(400).json({ message: 'Promo code must be a string.' });
    }

    const normalizedSlotTime = slotTime.trim();

    try {
        if (idempotencyKey) {
            const existingBooking = await Booking.findOne({ idempotencyKey });
            if (existingBooking) {
                return res.status(200).json({
                    message: 'Booking already confirmed.',
                    bookingId: existingBooking._id,
                    finalPrice: existingBooking.finalPrice,
                    deduplicated: true,
                });
            }
        }

        const experience = await Experience.findById(experienceId);
        if (!experience) {
            return res.status(404).json({ message: 'Experience not found.' });
        }

        const slot = experience.slots.find(
            (s) => toUtcDateKey(s.date) === requestedDateKey && s.time === normalizedSlotTime
        );

        if (!slot || !slot._id) {
            return res.status(404).json({ message: 'Selected date and time slot was not found.' });
        }

        if (isSlotInPast(slot.date, normalizedSlotTime)) {
            return res.status(400).json({ message: 'Cannot book a slot whose start time has already passed.' });
        }

        const pricing = calculateOrderPricing(experience.price, quantity, promoCodeUsed);
        if ('error' in pricing) {
            return res.status(400).json({ message: pricing.error });
        }

        const availableCapacity = slot.capacity - slot.bookedCount;
        if (!slot.isAvailable || availableCapacity < 1) {
            if (slot.isAvailable) {
                slot.isAvailable = false;
                await experience.save();
            }
            return res.status(400).json({ message: 'Sold out!' });
        }

        if (quantity > availableCapacity) {
            return res.status(400).json({
                message: `Capacity exceeded! Only ${availableCapacity} spot(s) left.`,
            });
        }

        // Atomically reserve capacity only if enough seats remain in the target slot.
        const updatedExperience = await Experience.findOneAndUpdate(
            {
                _id: experience._id,
                slots: {
                    $elemMatch: {
                        _id: slot._id,
                        isAvailable: true,
                        capacity: slot.capacity,
                        bookedCount: { $lte: slot.capacity - quantity },
                    },
                },
            },
            {
                $inc: { 'slots.$.bookedCount': quantity },
            },
            { new: true }
        );

        if (!updatedExperience) {
            return res.status(409).json({
                message: 'Selected slot no longer has enough available capacity. Please refresh and try again.',
            });
        }

        const updatedSlot = updatedExperience.slots.find((s) => String(s._id) === String(slot._id));
        if (updatedSlot && updatedSlot.bookedCount >= updatedSlot.capacity) {
            await Experience.updateOne(
                { _id: experience._id, 'slots._id': slot._id, 'slots.bookedCount': { $gte: updatedSlot.capacity } },
                { $set: { 'slots.$.isAvailable': false } }
            );
        }

        try {
            const booking = await Booking.create({
                experienceId: new mongoose.Types.ObjectId(String(experience._id)),
                slotDate: slot.date,
                slotTime: normalizedSlotTime,
                quantity,
                userName: userName.trim(),
                userEmail: userEmail.trim().toLowerCase(),
                promoCodeUsed: pricing.promoCodeUsed,
                subtotal: pricing.subtotal,
                taxes: pricing.taxes,
                discountAmount: pricing.discountAmount,
                finalPrice: pricing.finalPrice,
                status: 'confirmed',
                isConfirmed: true,
                ...(idempotencyKey ? { idempotencyKey } : {}),
            });

            return res.status(201).json({
                message: 'Booking confirmed!',
                bookingId: booking._id,
                finalPrice: booking.finalPrice,
            });
        } catch (bookingError) {
            // Roll back reserved seats if persisting the Booking document fails.
            await Experience.updateOne(
                { _id: experience._id, 'slots._id': slot._id },
                {
                    $inc: { 'slots.$.bookedCount': -quantity },
                    $set: { 'slots.$.isAvailable': true },
                }
            );

            if (idempotencyKey && isDuplicateKeyError(bookingError)) {
                const existingBooking = await Booking.findOne({ idempotencyKey });
                if (existingBooking) {
                    return res.status(200).json({
                        message: 'Booking already confirmed.',
                        bookingId: existingBooking._id,
                        finalPrice: existingBooking.finalPrice,
                        deduplicated: true,
                    });
                }
            }

            throw bookingError;
        }
    } catch (error) {
        console.error('Booking error:', error);
        return res.status(500).json({ message: 'Server error occurred while creating the booking.' });
    }
});

// PATCH /api/bookings/:id/cancel - Cancel a confirmed booking and release slot capacity.
router.patch('/:id/cancel', async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid booking ID format.' });
    }

    try {
        const booking = await Booking.findById(id);
        if (!booking) {
            return res.status(404).json({ message: 'Booking not found.' });
        }

        if (booking.status === 'cancelled' || !booking.isConfirmed) {
            return res.status(400).json({ message: 'This booking has already been cancelled.' });
        }

        if (isSlotInPast(booking.slotDate, booking.slotTime)) {
            return res.status(400).json({ message: 'Cannot cancel a booking whose slot has already started or passed.' });
        }

        // Atomically transition from confirmed -> cancelled so concurrent cancel requests cannot double-release seats.
        const cancelledBooking = await Booking.findOneAndUpdate(
            { _id: booking._id, status: 'confirmed' },
            {
                $set: {
                    status: 'cancelled',
                    isConfirmed: false,
                    cancelledAt: new Date(),
                },
            },
            { new: true }
        );

        if (!cancelledBooking) {
            return res.status(400).json({ message: 'This booking has already been cancelled.' });
        }

        const releaseQty = Math.max(1, cancelledBooking.quantity || 1);
        const bookingDateKey = toUtcDateKey(cancelledBooking.slotDate);

        if (bookingDateKey) {
            const experience = await Experience.findById(cancelledBooking.experienceId);
            const targetSlot = experience?.slots.find(
                (s) => toUtcDateKey(s.date) === bookingDateKey && s.time === cancelledBooking.slotTime
            );

            if (experience && targetSlot?._id) {
                const decrementBy = Math.min(targetSlot.bookedCount, releaseQty);
                await Experience.updateOne(
                    { _id: experience._id, 'slots._id': targetSlot._id },
                    {
                        $inc: { 'slots.$.bookedCount': -decrementBy },
                        $set: { 'slots.$.isAvailable': true },
                    }
                );
            }
        }

        return res.json({
            message: 'Booking cancelled and slot capacity restored.',
            bookingId: cancelledBooking._id,
            status: cancelledBooking.status,
        });
    } catch (error) {
        console.error('Cancel booking error:', error);
        return res.status(500).json({ message: 'Server error occurred while cancelling the booking.' });
    }
});

export default router;
