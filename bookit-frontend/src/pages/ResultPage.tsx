import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import axios from 'axios';
import { Ban, Calendar, CheckCircle2, Clock, Users, XCircle } from 'lucide-react';
import { cancelBooking, fetchBookingById } from '../api/apiService';
import type { BookingExperienceSummary, BookingRecord, CreateBookingResponse } from '../api/apiService';
import { formatCurrency, formatUtcDateDisplay, isSlotInPast } from '../utils/formatters';

interface ResultLocationState {
    success: boolean;
    confirmation?: CreateBookingResponse;
    message?: string;
}

const getExperienceTitle = (exp: BookingExperienceSummary | string | undefined): string => {
    if (exp && typeof exp === 'object' && 'title' in exp) {
        return exp.title;
    }
    return 'Booked Experience';
};

const ResultPage: React.FC = () => {
    const { bookingId: paramBookingId } = useParams<{ bookingId?: string }>();
    const location = useLocation();
    const state = location.state as ResultLocationState | null;

    const resolvedBookingId = paramBookingId || state?.confirmation?.bookingId;

    const [booking, setBooking] = useState<BookingRecord | null>(null);
    const [loadingBooking, setLoadingBooking] = useState<boolean>(Boolean(resolvedBookingId));
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [cancelling, setCancelling] = useState(false);
    const [cancelMessage, setCancelMessage] = useState<string | null>(null);

    useEffect(() => {
        if (!resolvedBookingId) {
            setLoadingBooking(false);
            return;
        }

        let cancelled = false;
        setLoadingBooking(true);
        setFetchError(null);

        fetchBookingById(resolvedBookingId)
            .then((record) => {
                if (!cancelled) {
                    setBooking(record);
                }
            })
            .catch((err) => {
                if (cancelled) return;
                if (!state?.success) {
                    const msg = axios.isAxiosError(err)
                        ? err.response?.data?.message || 'Unable to load booking details.'
                        : 'Unable to load booking details.';
                    setFetchError(msg);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingBooking(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [resolvedBookingId, state?.success]);

    const handleCancelBooking = async () => {
        if (!booking || cancelling) return;
        setCancelling(true);
        setCancelMessage(null);
        try {
            const res = await cancelBooking(booking._id);
            setBooking((prev) =>
                prev ? { ...prev, status: res.status, isConfirmed: false } : prev
            );
            setCancelMessage(res.message);
        } catch (err) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.message || 'Could not cancel booking.'
                : 'Could not cancel booking.';
            setCancelMessage(msg);
        } finally {
            setCancelling(false);
        }
    };

    if (loadingBooking && !state?.success) {
        return (
            <div className="max-w-lg mx-auto my-12 bg-white border border-stone-200 rounded-2xl p-8 text-center shadow-xs">
                <p className="text-base text-stone-500">Loading booking details...</p>
            </div>
        );
    }

    if (state && !state.success && !resolvedBookingId) {
        return (
            <div className="max-w-xl mx-auto my-8 bg-white border border-red-200 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
                <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                    <XCircle className="w-8 h-8" />
                </div>

                <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-[#18181B]">
                    Transaction Failed
                </h1>

                <p className="text-sm sm:text-base text-stone-600">
                    Unable to complete your booking. Please review the details below:
                </p>

                <p className="font-mono p-4 rounded-xl text-xs sm:text-sm w-full text-left bg-red-50/70 border border-red-200 text-red-900">
                    {state.message || 'An unexpected error occurred.'}
                </p>

                <div className="flex flex-wrap gap-3 justify-center pt-1">
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#FFD643] hover:bg-[#F5C316] text-sm font-semibold text-[#18181B] transition"
                    >
                        Explore Experiences
                    </Link>
                </div>
            </div>
        );
    }

    if (!resolvedBookingId || (fetchError && !state?.success)) {
        return (
            <div className="max-w-lg mx-auto my-8 bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-5 shadow-xs">
                <p className="text-lg font-medium text-red-600">{fetchError || 'No booking result found.'}</p>
                <div className="flex flex-wrap gap-3 justify-center">
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-stone-100 hover:bg-stone-200 text-sm font-semibold text-[#18181B] transition"
                    >
                        Back to Home
                    </Link>
                    <Link
                        to="/bookings"
                        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#FFD643] hover:bg-[#F5C316] text-sm font-semibold text-[#18181B] transition"
                    >
                        Lookup Bookings
                    </Link>
                </div>
            </div>
        );
    }

    const isCancelled = booking?.status === 'cancelled';
    const canCancel = Boolean(
        booking &&
            booking.status === 'confirmed' &&
            !isSlotInPast(booking.slotDate, booking.slotTime)
    );

    return (
        <div className="max-w-lg mx-auto my-6 sm:my-10 bg-white border border-amber-200/90 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-5">
            {!isCancelled ? (
                <div className="w-16 h-16 rounded-full bg-green-50 border border-green-200 text-green-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-9 h-9" />
                </div>
            ) : (
                <div className="w-16 h-16 rounded-full bg-stone-100 border border-stone-200 text-stone-600 flex items-center justify-center mx-auto">
                    <Ban className="w-8 h-8" />
                </div>
            )}

            <div className="space-y-1">
                <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-[#18181B]">
                    {isCancelled ? 'Booking Cancelled' : 'Booking Confirmed'}
                </h1>
                <p className="text-xs sm:text-sm text-stone-500">
                    Ref ID: <span className="font-mono font-medium text-[#18181B]">{resolvedBookingId}</span>
                </p>
            </div>

            {booking && (
                <div className="w-full bg-[#FFFDF5] border border-amber-100 rounded-xl p-4 sm:p-5 text-left space-y-3 text-sm">
                    <div className="flex justify-between gap-4 border-b border-amber-100/80 pb-2.5">
                        <span className="text-stone-500">Experience</span>
                        <span className="font-semibold text-[#18181B] text-right">
                            {getExperienceTitle(booking.experienceId)}
                        </span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="inline-flex items-center gap-1.5 text-stone-500">
                            <Calendar className="w-3.5 h-3.5 text-amber-600" />
                            Date
                        </span>
                        <span className="font-medium text-[#18181B]">{formatUtcDateDisplay(booking.slotDate)}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="inline-flex items-center gap-1.5 text-stone-500">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            Time
                        </span>
                        <span className="font-medium text-[#18181B]">{booking.slotTime}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="inline-flex items-center gap-1.5 text-stone-500">
                            <Users className="w-3.5 h-3.5 text-amber-600" />
                            Guests
                        </span>
                        <span className="font-medium text-[#18181B]">{booking.quantity}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                        <span className="text-stone-500">Total Paid</span>
                        <span className="font-bold text-[#18181B]">{formatCurrency(booking.finalPrice, 2)}</span>
                    </div>
                    <div className="flex justify-between gap-4 items-center pt-1 border-t border-amber-100/80">
                        <span className="text-stone-500">Status</span>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                                isCancelled
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-green-100 text-green-700'
                            }`}
                        >
                            {booking.status}
                        </span>
                    </div>
                </div>
            )}

            {cancelMessage && (
                <p className={`text-sm font-medium ${isCancelled ? 'text-green-700' : 'text-red-600'}`}>
                    {cancelMessage}
                </p>
            )}

            <div className="pt-2 flex flex-wrap gap-3 justify-center">
                <Link
                    to="/"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-stone-100 hover:bg-stone-200 text-sm font-semibold text-[#18181B] transition"
                >
                    Back to Home
                </Link>

                <Link
                    to="/bookings"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#FFD643] hover:bg-[#F5C316] text-sm font-semibold text-[#18181B] transition"
                >
                    My Bookings
                </Link>

                {canCancel && (
                    <button
                        type="button"
                        onClick={handleCancelBooking}
                        disabled={cancelling}
                        className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white transition disabled:opacity-50 cursor-pointer"
                    >
                        {cancelling ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                )}
            </div>
        </div>
    );
};

export default ResultPage;
