import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Calendar, ChevronLeft, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { fetchExperienceDetails } from '../api/apiService';
import type { CheckoutBookingData, ExperienceDetail, Slot } from '../api/apiService';
import BookingSummary from '../components/BookingSummary';
import ImageWithFallback from '../components/ImageWithFallback';
import {
    formatUtcDateDisplay,
    formatUtcDateParts,
    generateIdempotencyKey,
    isSlotInPast,
    parseTimeToMinutes,
    toUtcDateKey,
} from '../utils/formatters';

const DetailsPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [detail, setDetail] = useState<ExperienceDetail | null>(null);
    const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
    const [selectedDate, setSelectedDate] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (!id) {
            setErrorMsg('No experience ID provided.');
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);
        setErrorMsg(null);
        setSelectedSlot(null);

        fetchExperienceDetails(id)
            .then((data) => {
                if (cancelled) return;
                setDetail(data);
                const uniqueDates = data.slots
                    .filter((slot) => !isSlotInPast(slot.date, slot.time))
                    .map((slot) => toUtcDateKey(slot.date))
                    .filter((dateKey, index, self) => dateKey !== '' && self.indexOf(dateKey) === index)
                    .sort();
                setSelectedDate(uniqueDates[0] ?? null);
            })
            .catch((err) => {
                if (cancelled) return;
                if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 400)) {
                    setErrorMsg('No such experience exists.');
                } else {
                    setErrorMsg('Failed to load experience details. Please try again later.');
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [id]);

    const upcomingSlots = useMemo(() => {
        if (!detail) return [];
        return detail.slots.filter((slot) => !isSlotInPast(slot.date, slot.time));
    }, [detail]);

    const availableDates = useMemo(() => {
        return upcomingSlots
            .map((slot) => toUtcDateKey(slot.date))
            .filter((dateKey, index, self) => dateKey !== '' && self.indexOf(dateKey) === index)
            .sort();
    }, [upcomingSlots]);

    const availableTimes = useMemo(() => {
        if (!selectedDate) return [];
        return upcomingSlots
            .filter((slot) => toUtcDateKey(slot.date) === selectedDate)
            .sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time));
    }, [upcomingSlots, selectedDate]);

    const handleBack = () => {
        if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
            navigate(-1);
        } else {
            navigate('/');
        }
    };

    const handleBookNow = (quantity: number, subtotal: number, taxes: number, finalPrice: number) => {
        if (!selectedSlot || !detail) {
            return;
        }

        const bookingPayload: CheckoutBookingData = {
            experienceId: detail._id,
            experienceTitle: detail.title,
            originalPrice: detail.price,
            quantity,
            subtotal,
            taxes,
            finalPrice,
            idempotencyKey: generateIdempotencyKey(),
            selectedSlot: {
                _id: selectedSlot._id,
                date: new Date(selectedSlot.date).toISOString(),
                time: selectedSlot.time,
                capacity: selectedSlot.capacity,
                bookedCount: selectedSlot.bookedCount,
                isAvailable: selectedSlot.isAvailable,
            },
        };

        sessionStorage.setItem('bookingData', JSON.stringify(bookingPayload));
        navigate('/checkout', { state: bookingPayload });
    };

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-8 w-28 bg-stone-200 rounded-lg" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-4">
                        <div className="h-64 lg:h-96 bg-amber-50 rounded-2xl" />
                        <div className="h-44 bg-white border border-stone-200 rounded-2xl" />
                    </div>
                    <div className="h-64 bg-white border border-stone-200 rounded-2xl" />
                </div>
            </div>
        );
    }

    if (errorMsg || !detail) {
        return (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-4 max-w-lg mx-auto my-8 shadow-sm">
                <p className="text-red-600 font-medium text-lg">{errorMsg || 'Experience not found.'}</p>
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="min-h-[44px] px-5 bg-[#FFD643] rounded-xl text-sm font-semibold text-[#18181B] hover:bg-[#F5C316] transition cursor-pointer"
                >
                    Back to Experiences
                </button>
            </div>
        );
    }

    const selectedSlotRemaining = selectedSlot ? Math.max(0, selectedSlot.capacity - selectedSlot.bookedCount) : 0;

    return (
        <div className="space-y-6 pb-8">
            <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-[#18181B] hover:bg-amber-50 transition cursor-pointer"
            >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to experiences</span>
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
                {/* Left Column */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="w-full rounded-2xl overflow-hidden shadow-sm border border-stone-200/80 h-[220px] sm:h-[320px] lg:h-[400px] bg-amber-50">
                        <ImageWithFallback
                            src={detail.image}
                            alt={detail.title}
                            className="w-full h-full object-cover"
                        />
                    </div>

                    <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-7 shadow-2xs space-y-6">
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                {detail.location && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FEF7DC] border border-amber-200 rounded-full text-xs font-semibold text-amber-900">
                                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                                        {detail.location}
                                    </span>
                                )}
                                {detail.duration && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-100 rounded-full text-xs font-semibold text-stone-700">
                                        <Clock className="w-3.5 h-3.5 text-stone-500" />
                                        {detail.duration}
                                    </span>
                                )}
                            </div>

                            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-[#18181B] leading-tight">
                                {detail.title}
                            </h1>

                            <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
                                {detail.description}
                            </p>
                        </div>

                        <div className="h-px bg-stone-100" />

                        {/* Date Selector */}
                        <div className="space-y-3">
                            <h2 className="flex items-center gap-2 text-base font-semibold text-[#18181B]">
                                <Calendar className="w-4 h-4 text-amber-600" />
                                <span>Choose a date</span>
                            </h2>

                            {availableDates.length === 0 ? (
                                <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-4 border border-stone-200">
                                    No upcoming dates are currently available.
                                </p>
                            ) : (
                                <div className="flex flex-wrap gap-2.5">
                                    {availableDates.map((dateString) => {
                                        const isSelected = selectedDate === dateString;
                                        const { weekday, monthDay } = formatUtcDateParts(dateString);
                                        return (
                                            <button
                                                type="button"
                                                key={dateString}
                                                onClick={() => {
                                                    setSelectedDate(dateString);
                                                    setSelectedSlot(null);
                                                }}
                                                className={`min-h-[56px] min-w-[82px] px-3.5 py-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center ${
                                                    isSelected
                                                        ? 'bg-[#FFD643] border-amber-400 text-[#18181B] shadow-xs ring-2 ring-amber-200/70'
                                                        : 'bg-white border-stone-200 text-stone-700 hover:border-amber-300 hover:bg-amber-50/40'
                                                }`}
                                            >
                                                <span className={`text-[11px] uppercase tracking-wide font-semibold ${isSelected ? 'text-amber-950' : 'text-stone-400'}`}>
                                                    {weekday}
                                                </span>
                                                <span className="text-sm font-bold">{monthDay}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Time Selector */}
                        <div className="space-y-3">
                            <h2 className="flex items-center gap-2 text-base font-semibold text-[#18181B]">
                                <Clock className="w-4 h-4 text-amber-600" />
                                <span>Choose a time slot</span>
                            </h2>

                            <div className="flex flex-wrap gap-2.5">
                                {availableTimes.map((slot, index) => {
                                    const slotId = slot._id || String(index);
                                    const isSelected = selectedSlot?._id === slot._id;
                                    const seatsLeft = slot.capacity - slot.bookedCount;
                                    const isSoldOut = !slot.isAvailable || seatsLeft <= 0;

                                    if (isSoldOut) {
                                        return (
                                            <button
                                                type="button"
                                                key={slotId}
                                                disabled
                                                className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 bg-stone-100 text-stone-400 flex items-center gap-2 cursor-not-allowed"
                                            >
                                                <span className="text-sm font-medium line-through">{slot.time}</span>
                                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-200 text-stone-500">
                                                    Sold out
                                                </span>
                                            </button>
                                        );
                                    }

                                    return (
                                        <button
                                            type="button"
                                            key={slotId}
                                            onClick={() => setSelectedSlot(slot)}
                                            className={`min-h-[44px] px-4 py-2 rounded-xl border flex items-center gap-2.5 transition cursor-pointer ${
                                                isSelected
                                                    ? 'bg-[#FFD643] border-amber-400 text-[#18181B] shadow-xs ring-2 ring-amber-200/70'
                                                    : 'bg-white border-stone-200 text-[#18181B] hover:border-amber-300 hover:bg-amber-50/40'
                                            }`}
                                        >
                                            <span className="text-sm font-semibold">{slot.time}</span>
                                            <span
                                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                                    isSelected
                                                        ? 'bg-white/80 text-amber-900'
                                                        : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                                }`}
                                            >
                                                {seatsLeft} left
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <p className="text-xs text-stone-400">
                                All times are in IST (GMT +5:30).
                            </p>
                        </div>

                        {/* About Banner */}
                        <div className="bg-[#FEF7DC]/70 border border-amber-200/70 rounded-xl p-4 flex items-start gap-3">
                            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="space-y-0.5 text-xs sm:text-sm text-stone-700">
                                <p className="font-semibold text-[#18181B]">Included with your booking</p>
                                <p>
                                    Certified guides, safety briefing, and gear included for {detail.location} ({detail.duration}).
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column */}
                <div className="lg:col-span-1 lg:sticky lg:top-28">
                    {selectedSlot && selectedSlotRemaining > 0 ? (
                        <BookingSummary
                            key={selectedSlot._id || selectedSlot.time}
                            experiencePrice={detail.price}
                            maxQuantity={selectedSlotRemaining}
                            selectedDateLabel={formatUtcDateDisplay(selectedSlot.date)}
                            selectedTime={selectedSlot.time}
                            onConfirm={handleBookNow}
                        />
                    ) : (
                        <div className="bg-white border border-amber-200/80 rounded-2xl p-6 text-center space-y-2 shadow-xs">
                            <div className="w-10 h-10 rounded-full bg-[#FEF7DC] text-amber-600 flex items-center justify-center mx-auto">
                                <Calendar className="w-5 h-5" />
                            </div>
                            <p className="text-sm font-semibold text-[#18181B]">Select a date &amp; time slot</p>
                            <p className="text-xs text-stone-500">
                                Choose an available slot to review pricing and continue to checkout.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DetailsPage;
