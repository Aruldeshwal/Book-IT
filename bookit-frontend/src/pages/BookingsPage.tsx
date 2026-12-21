import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { cancelBooking, fetchBookingById, fetchBookingsByEmail } from '../api/apiService';
import type { BookingExperienceSummary, BookingRecord } from '../api/apiService';
import ImageWithFallback from '../components/ImageWithFallback';
import { formatCurrency, isSlotInPast, toUtcDateKey } from '../utils/formatters';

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
        <div className="max-w-3xl mx-auto py-4 space-y-6 font-sans text-[#161616]">
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-2xl font-medium">My Bookings</h1>
                <Link
                    to="/"
                    className="text-sm font-medium text-[#161616] underline hover:opacity-80"
                >
                    Browse Experiences
                </Link>
            </div>

            <form onSubmit={handleLookup} className="bg-[#EFEFEF] p-4 sm:p-6 rounded-xl flex flex-col sm:flex-row gap-3">
                <input
                    type="text"
                    aria-label="Email or Booking Ref ID"
                    value={lookupValue}
                    onChange={(e) => setLookupValue(e.target.value)}
                    placeholder="Enter your email address or Booking Ref ID"
                    className="flex-1 bg-[#DDDDDD] rounded-md px-4 h-[42px] text-sm placeholder-[#727272] focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                />
                <button
                    type="submit"
                    disabled={loading}
                    className="bg-[#FFD643] hover:bg-[#FFC000] text-[#161616] font-medium text-sm px-6 h-[42px] rounded-lg transition disabled:opacity-50 cursor-pointer"
                >
                    {loading ? 'Searching...' : 'Find Bookings'}
                </button>
            </form>

            {errorMsg && (
                <p className="text-sm text-red-600">{errorMsg}</p>
            )}

            {searched && !loading && !errorMsg && bookings.length === 0 && (
                <p className="text-sm text-[#6C6C6C] text-center py-8">
                    No bookings found for "{lookupValue.trim()}".
                </p>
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
                            className="bg-[#F0F0F0] rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                        >
                            <div className="flex items-start gap-4">
                                {exp.image && (
                                    <ImageWithFallback
                                        src={exp.image}
                                        alt={exp.title}
                                        className="w-20 h-20 rounded-lg object-cover shrink-0"
                                    />
                                )}
                                <div className="space-y-1 text-sm">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-base font-medium text-[#161616]">{exp.title}</h2>
                                        <span
                                            className={`px-2 py-0.5 rounded text-xs font-medium capitalize ${
                                                isCancelled
                                                    ? 'bg-red-100 text-red-700'
                                                    : 'bg-green-100 text-green-700'
                                            }`}
                                        >
                                            {booking.status}
                                        </span>
                                    </div>
                                    <p className="text-[#656565]">
                                        {toUtcDateKey(booking.slotDate)} · {booking.slotTime} · Qty: {booking.quantity}
                                    </p>
                                    <p className="text-xs text-[#656565]">
                                        Ref: <span className="font-mono">{booking._id}</span> · Total: {formatCurrency(booking.finalPrice, 2)}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                                <Link
                                    to={`/result/${booking._id}`}
                                    className="px-3 py-1.5 rounded-md bg-[#E3E3E3] text-xs font-medium text-[#161616] hover:opacity-80"
                                >
                                    Details
                                </Link>
                                {canCancel && (
                                    <button
                                        type="button"
                                        onClick={() => handleCancel(booking._id)}
                                        disabled={cancellingId === booking._id}
                                        className="px-3 py-1.5 rounded-md bg-red-600 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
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
