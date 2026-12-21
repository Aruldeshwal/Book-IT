import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import axios from 'axios';
import { cancelBooking, fetchBookingById } from '../api/apiService';
import type { BookingExperienceSummary, BookingRecord, CreateBookingResponse } from '../api/apiService';
import { formatCurrency, isSlotInPast, toUtcDateKey } from '../utils/formatters';

interface ResultLocationState {
    success: boolean;
    confirmation?: CreateBookingResponse;
    message?: string;
}

const SuccessIcon = () => (
    <svg width="70" height="70" viewBox="0 0 70 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
            d="M35 0C44.2826 0 53.185 3.68749 59.7487 10.2513C66.3125 16.815 70 25.7174 70 35C70 44.2826 66.3125 53.185 59.7487 59.7487C53.185 66.3125 44.2826 70 35 70C25.7174 70 16.815 66.3125 10.2513 59.7487C3.68749 53.185 0 44.2826 0 35C0 25.7174 3.68749 16.815 10.2513 10.2513C16.815 3.68749 25.7174 0 35 0ZM30.64 41.905L22.865 34.125C22.5863 33.8463 22.2554 33.6252 21.8912 33.4743C21.527 33.3235 21.1367 33.2458 20.7425 33.2458C20.3483 33.2458 19.958 33.3235 19.5938 33.4743C19.2296 33.6252 18.8987 33.8463 18.62 34.125C18.0571 34.6879 17.7408 35.4514 17.7408 36.2475C17.7408 37.0436 18.0571 37.8071 18.62 38.37L28.52 48.27C28.7979 48.5501 29.1286 48.7725 29.4929 48.9242C29.8572 49.076 30.2479 49.1541 30.6425 49.1541C31.0371 49.1541 31.4278 49.076 31.7921 48.9242C32.1564 48.7725 32.4871 48.5501 32.765 48.27L53.265 27.765C53.5475 27.4874 53.7722 27.1567 53.9261 26.7918C54.0801 26.427 54.1604 26.0352 54.1622 25.6392C54.164 25.2432 54.0875 24.8508 53.9369 24.4845C53.7863 24.1182 53.5647 23.7854 53.2848 23.5052C53.005 23.225 52.6724 23.003 52.3063 22.852C51.9402 22.701 51.5478 22.6239 51.1518 22.6253C50.7558 22.6267 50.364 22.7064 49.999 22.86C49.6339 23.0136 49.3029 23.2379 49.025 23.52L30.64 41.905Z"
            fill="#24AC39"
        />
    </svg>
);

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

    const backButtonClasses = 'px-4 py-2 text-base font-normal rounded-md transition hover:opacity-80';

    if (loadingBooking && !state?.success) {
        return (
            <div className="min-h-screen pt-10 md:pt-20 px-4 flex flex-col items-center justify-start bg-[#F9F9F9] font-sans text-center">
                <p className="text-lg text-[#656565]">Loading booking details...</p>
            </div>
        );
    }

    if (state && !state.success && !resolvedBookingId) {
        return (
            <div className="min-h-screen pt-10 md:pt-20 px-4 flex flex-col items-center justify-start bg-[#F9F9F9] font-sans text-center">
                <div className="w-full max-w-xl mx-auto flex flex-col items-center space-y-4 md:space-y-6 p-6 md:p-8 rounded-xl shadow-lg bg-[#FFD6D6]">
                    <h2 className="text-2xl md:text-3xl font-bold text-red-700">Transaction Failed</h2>

                    <p className="text-base md:text-lg text-gray-700">
                        Unable to complete your booking. Please review the details below:
                    </p>

                    <p className="font-mono p-4 rounded-md text-sm w-full text-left bg-[#FFEBEB] border border-[#FFD6D6] text-[#161616]">
                        {state.message || 'An unexpected error occurred.'}
                    </p>

                    <Link to="/" className={`${backButtonClasses} bg-red-600 text-white`}>
                        Try Another Experience
                    </Link>
                </div>
            </div>
        );
    }

    if (!resolvedBookingId || (fetchError && !state?.success)) {
        return (
            <div className="min-h-screen pt-10 md:pt-20 px-4 flex flex-col items-center justify-start bg-[#F9F9F9] font-sans text-center space-y-6">
                <p className="text-xl text-red-600">{fetchError || 'No booking result found.'}</p>
                <div className="flex flex-wrap gap-3 justify-center">
                    <Link
                        to="/"
                        className={backButtonClasses}
                        style={{ background: '#E3E3E3', color: '#656565' }}
                    >
                        Back to Home
                    </Link>
                    <Link
                        to="/bookings"
                        className="px-4 py-2 text-base font-medium rounded-md bg-[#FFD643] text-[#161616] hover:bg-[#FFC000] transition"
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
        <div className="min-h-screen pt-10 md:pt-20 px-4 flex flex-col items-center justify-start bg-[#F9F9F9] font-sans text-center">
            <div className="w-full max-w-lg mx-auto flex flex-col items-center space-y-3 md:space-y-4">
                {!isCancelled ? (
                    <SuccessIcon />
                ) : (
                    <div className="w-[70px] h-[70px] rounded-full bg-gray-300 flex items-center justify-center text-2xl font-bold text-[#161616]">
                        ✕
                    </div>
                )}

                <h2 className="text-2xl md:text-[32px] font-medium leading-9 md:leading-10 text-center text-[#161616]">
                    {isCancelled ? 'Booking Cancelled' : 'Booking Confirmed'}
                </h2>

                <p className="text-lg font-normal leading-6 text-center text-[#656565]">
                    Ref ID: {resolvedBookingId}
                </p>

                {booking && (
                    <div className="w-full bg-[#EFEFEF] rounded-xl p-5 text-left space-y-2 text-sm text-[#161616] mt-2">
                        <div className="flex justify-between gap-4">
                            <span className="text-[#656565]">Experience</span>
                            <span className="font-medium text-right">{getExperienceTitle(booking.experienceId)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-[#656565]">Date &amp; Time</span>
                            <span>{toUtcDateKey(booking.slotDate)} · {booking.slotTime}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-[#656565]">Quantity</span>
                            <span>{booking.quantity}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-[#656565]">Total Paid</span>
                            <span className="font-medium">{formatCurrency(booking.finalPrice, 2)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="text-[#656565]">Status</span>
                            <span className={`font-medium capitalize ${isCancelled ? 'text-red-600' : 'text-green-700'}`}>
                                {booking.status}
                            </span>
                        </div>
                    </div>
                )}

                {cancelMessage && (
                    <p className={`text-sm ${isCancelled ? 'text-green-700' : 'text-red-600'}`}>
                        {cancelMessage}
                    </p>
                )}

                <div className="pt-4 md:pt-6 flex flex-wrap gap-3 justify-center">
                    <Link
                        to="/"
                        className={backButtonClasses}
                        style={{ background: '#E3E3E3', color: '#656565' }}
                    >
                        Back to Home
                    </Link>

                    <Link
                        to="/bookings"
                        className="px-4 py-2 text-base font-normal rounded-md bg-[#FFD643] text-[#161616] hover:bg-[#FFC000] transition"
                    >
                        My Bookings
                    </Link>

                    {canCancel && (
                        <button
                            type="button"
                            onClick={handleCancelBooking}
                            disabled={cancelling}
                            className="px-4 py-2 text-base font-normal rounded-md bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50 cursor-pointer"
                        >
                            {cancelling ? 'Cancelling...' : 'Cancel Booking'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResultPage;
