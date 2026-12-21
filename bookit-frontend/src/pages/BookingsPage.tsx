import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Calendar, Clock, Search, Users } from 'lucide-react';
import { cancelBooking, fetchBookingById, fetchBookingsByEmail } from '../api/apiService';
import type { BookingExperienceSummary, BookingRecord } from '../api/apiService';
import ImageWithFallback from '../components/ImageWithFallback';
import { formatCurrency, formatUtcDateDisplay, isSlotInPast } from '../utils/formatters';

const getExperienceInfo = (exp: BookingExperienceSummary | string | undefined) => {
    if (exp && typeof exp === 'object') {
        return {
            title: exp.title || 'Experience',
            location: exp.location || '',
            image: exp.image || '',
        };
    }
    return { title: 'Experience', location: '', image: '' };
};

const BookingsPage: React.FC = () => {
    const [lookupValue, setLookupValue] = useState('');
    const [bookings, setBookings] = useState<BookingRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [searched, setSearched] = useState(false);
    const [cancellingId, setCancellingId] = useState<string | null>(null);

    const handleLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = lookupValue.trim();
        if (!trimmed) {
            setErrorMsg('Enter an email address or booking Ref ID.');
            return;
        }

        setLoading(true);
        setErrorMsg(null);
        setSearched(true);

        try {
            if (trimmed.includes('@')) {
                const records = await fetchBookingsByEmail(trimmed);
                setBookings(records);
            } else {
                const record = await fetchBookingById(trimmed);
                setBookings([record]);
            }
        } catch (err) {
            setBookings([]);
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.message || 'No matching booking found.'
                : 'Unable to look up bookings.';
            setErrorMsg(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async (bookingId: string) => {
        if (cancellingId) return;
        setCancellingId(bookingId);
        setErrorMsg(null);
        try {
            const res = await cancelBooking(bookingId);
            setBookings((prev) =>
                prev.map((b) =>
                    b._id === bookingId ? { ...b, status: res.status, isConfirmed: false } : b
                )
            );
        } catch (err) {
            const msg = axios.isAxiosError(err)
                ? err.response?.data?.message || 'Failed to cancel booking.'
                : 'Failed to cancel booking.';
            setErrorMsg(msg);
        } finally {
            setCancellingId(null);
        }
    };

    return (
        <div className="max-w-3xl mx-auto py-2 sm:py-4 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-[#18181B]">
                        My Bookings
                    </h1>
                    <p className="text-sm text-stone-500 mt-1">
                        View your upcoming reservations or cancel a slot.
                    </p>
                </div>
                <Link
                    to="/"
                    className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-white border border-stone-200 hover:border-amber-300 text-sm font-semibold text-[#18181B] transition"
                >
                    Browse Experiences
                </Link>
            </div>

            <form
                onSubmit={handleLookup}
                className="bg-white border border-amber-200/90 p-4 sm:p-5 rounded-2xl shadow-2xs flex flex-col sm:flex-row gap-3"
            >
                <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
                    <input
                        type="text"
                        aria-label="Email or Booking Ref ID"
                        value={lookupValue}
                        onChange={(e) => setLookupValue(e.target.value)}
                        placeholder="Enter your email address or Booking Ref ID"
                        className="w-full min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 text-sm text-[#18181B] placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 transition"
                    />
                </div>
                <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[44px] bg-[#FFD643] hover:bg-[#F5C316] text-[#18181B] font-semibold text-sm px-6 rounded-xl transition disabled:opacity-50 cursor-pointer shrink-0"
                >
                    {loading ? 'Searching...' : 'Find Bookings'}
                </button>
            </form>

            {errorMsg && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm font-medium text-red-700">
                    {errorMsg}
                </div>
            )}

            {searched && !loading && !errorMsg && bookings.length === 0 && (
                <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-stone-500">
                    No bookings found for "{lookupValue.trim()}".
                </div>
            )}

            <div className="space-y-4">
                {bookings.map((booking) => {
                    const exp = getExperienceInfo(booking.experienceId);
                    const isCancelled = booking.status === 'cancelled';
                    const canCancel =
                        booking.status === 'confirmed' &&
                        !isSlotInPast(booking.slotDate, booking.slotTime);

                    return (
                        <div
                            key={booking._id}
                            className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                        >
                            <div className="flex items-start gap-4">
                                {exp.image && (
                                    <ImageWithFallback
                                        src={exp.image}
                                        alt={exp.title}
                                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-amber-50"
                                    />
                                )}
                                <div className="space-y-1.5 text-sm">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="font-[var(--font-display)] text-base font-bold text-[#18181B]">
                                            {exp.title}
                                        </h2>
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
                                    <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-stone-600">
                                        <span className="inline-flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5 text-amber-600" />
                                            {formatUtcDateDisplay(booking.slotDate)}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                                            {booking.slotTime}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5 text-amber-600" />
                                            {booking.quantity}
                                        </span>
                                    </div>
                                    <p className="text-xs text-stone-500">
                                        Ref: <span className="font-mono text-[#18181B]">{booking._id}</span> · Total:{' '}
                                        <span className="font-semibold text-[#18181B]">
                                            {formatCurrency(booking.finalPrice, 2)}
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 self-stretch sm:self-center">
                                <Link
                                    to={`/result/${booking._id}`}
                                    className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs sm:text-sm font-semibold text-[#18181B] transition"
                                >
                                    Details
                                </Link>
                                {canCancel && (
                                    <button
                                        type="button"
                                        onClick={() => handleCancel(booking._id)}
                                        disabled={cancellingId === booking._id}
                                        className="flex-1 sm:flex-initial inline-flex items-center justify-center min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-xs sm:text-sm font-semibold text-white disabled:opacity-50 cursor-pointer transition"
                                    >
                                        {cancellingId === booking._id ? 'Cancelling...' : 'Cancel'}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default BookingsPage;
