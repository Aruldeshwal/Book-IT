import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { fetchExperienceDetails } from '../api/apiService';
import type { CheckoutBookingData, ExperienceDetail, Slot } from '../api/apiService';
import BookingSummary from '../components/BookingSummary';
import ImageWithFallback from '../components/ImageWithFallback';
import {
    formatUtcDateShort,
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

    if (loading) return <div className="text-center text-lg py-10">Acquiring the fine details...</div>;
    if (errorMsg || !detail) {
        return (
            <div className="text-center py-10 space-y-4">
                <p className="text-red-600 text-lg">{errorMsg || 'Experience not found.'}</p>
                <button
                    type="button"
                    onClick={() => navigate('/')}
                    className="px-4 py-2 bg-[#FFD643] rounded-md text-sm font-medium text-[#161616] hover:bg-[#FFC000] transition cursor-pointer"
                >
                    Back to Experiences
                </button>
            </div>
        );
    }

    const selectedSlotRemaining = selectedSlot ? Math.max(0, selectedSlot.capacity - selectedSlot.bookedCount) : 0;

    return (
        <div className="font-sans text-[#161616] pb-10">
            <button
                type="button"
                onClick={handleBack}
                className="flex items-center space-x-2 mb-8 mt-2 cursor-pointer hover:opacity-80 transition"
            >
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.152 5.4937H2.8437L6.91037 1.42704C7.23537 1.10204 7.23537 0.568703 6.91037 0.243703C6.83328 0.16645 6.7417 0.105161 6.64089 0.0633426C6.54008 0.0215248 6.43201 0 6.32287 0C6.21373 0 6.10566 0.0215248 6.00485 0.0633426C5.90404 0.105161 5.81247 0.16645 5.73537 0.243703L0.243704 5.73537C0.166451 5.81246 0.105161 5.90404 0.063343 6.00485C0.0215252 6.10566 0 6.21373 0 6.32287C0 6.43201 0.0215252 6.54008 0.063343 6.64089C0.105161 6.7417 0.166451 6.83328 0.243704 6.91037L5.73537 12.402C5.81252 12.4792 5.90411 12.5404 6.00492 12.5821C6.10572 12.6239 6.21376 12.6454 6.32287 12.6454C6.43198 12.6454 6.54002 12.6239 6.64082 12.5821C6.74163 12.5404 6.83322 12.4792 6.91037 12.402C6.98752 12.3249 7.04872 12.2333 7.09048 12.1325C7.13223 12.0317 7.15372 11.9236 7.15372 11.8145C7.15372 11.7054 7.13223 11.5974 7.09048 11.4966C7.04872 11.3958 6.98752 11.3042 6.91037 11.227L2.8437 7.16037H12.152C12.6104 7.16037 12.9854 6.78537 12.9854 6.32704C12.9854 5.8687 12.6104 5.4937 12.152 5.4937Z" fill="black" />
                </svg>

                <span className="text-sm font-medium text-[#161616] leading-[18px]">
                    Details
                </span>
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 flex flex-col space-y-8">
                    <div className="w-full rounded-xl overflow-hidden shadow-md h-[200px] lg:h-[381px] bg-gray-300">
                        <ImageWithFallback
                            src={detail.image}
                            alt={detail.title}
                            className="w-full h-full object-cover"
                        />
                    </div>

                    <div className="flex flex-col space-y-8">
                        <div className="flex flex-col space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-2xl font-medium leading-8 text-[#161616]">
                                    {detail.title}
                                </h2>
                                <div className="flex items-center gap-2 text-xs font-medium text-[#161616]">
                                    {detail.location && (
                                        <span className="px-2.5 py-1 bg-[#E5E5E5] rounded-md">
                                            {detail.location}
                                        </span>
                                    )}
                                    {detail.duration && (
                                        <span className="px-2.5 py-1 bg-[#E5E5E5] rounded-md">
                                            {detail.duration}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <p className="text-base font-normal leading-6 text-[#6C6C6C]">
                                {detail.description}
                            </p>
                        </div>

                        <div className="flex flex-col space-y-6">
                            <div className="flex flex-col space-y-3">
                                <h3 className="text-lg font-medium leading-[22px] text-[#161616]">
                                    Choose date
                                </h3>

                                {availableDates.length === 0 ? (
                                    <p className="text-sm text-[#838383]">No upcoming dates are currently available.</p>
                                ) : (
                                    <div className="flex flex-wrap gap-3">
                                        {availableDates.map((dateString) => {
                                            const isSelected = selectedDate === dateString;
                                            return (
                                                <button
                                                    type="button"
                                                    key={dateString}
                                                    onClick={() => {
                                                        setSelectedDate(dateString);
                                                        setSelectedSlot(null);
                                                    }}
                                                    className={`px-3 py-2 text-sm rounded-md transition border shrink-0 cursor-pointer ${
                                                        isSelected
                                                            ? 'bg-[#FFD643] text-[#161616] border-transparent'
                                                            : 'border-[#BDBDBD] text-[#838383] hover:border-[#FFD643]'
                                                    }`}
                                                >
                                                    {formatUtcDateShort(dateString)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col space-y-3">
                                <h3 className="text-lg font-medium leading-[22px] text-[#161616]">
                                    Choose time
                                </h3>

                                <div className="flex flex-col space-y-3">
                                    <div className="flex flex-wrap gap-4">
                                        {availableTimes.map((slot, index) => {
                                            const slotId = slot._id || String(index);
                                            const isSelected = selectedSlot?._id === slot._id;
                                            const seatsLeft = slot.capacity - slot.bookedCount;
                                            const isSoldOut = !slot.isAvailable || seatsLeft <= 0;

                                            let slotClasses = 'px-3 py-2 text-sm rounded-md transition border flex items-center gap-1.5';
                                            let timeTextClass = 'text-sm font-normal leading-[18px]';
                                            let leftTextClass = 'text-[10px] font-medium leading-[12px]';
                                            let statusElement = null;

                                            if (isSoldOut) {
                                                slotClasses += ' bg-[#CCCCCC] cursor-not-allowed';
                                                timeTextClass += ' text-[#838383] line-through';
                                                statusElement = <span className="text-[#6A6A6A] line-through">Sold out</span>;
                                            } else if (isSelected) {
                                                slotClasses += ' bg-[#FFD643] text-[#161616] border-transparent cursor-pointer';
                                                timeTextClass += ' text-[#161616]';
                                                leftTextClass += ' text-[#FF4C0A]';
                                            } else {
                                                slotClasses += ' border-[#BDBDBD] text-[#838383] hover:border-[#FFD643] cursor-pointer';
                                                timeTextClass += ' text-[#838383]';
                                                leftTextClass += ' text-[#FF4C0A]';
                                            }

                                            if (!isSoldOut) {
                                                statusElement = <span className={leftTextClass}>{seatsLeft} left</span>;
                                            }

                                            return (
                                                <button
                                                    type="button"
                                                    key={slotId}
                                                    onClick={() => setSelectedSlot(slot)}
                                                    disabled={isSoldOut}
                                                    className={slotClasses}
                                                >
                                                    <span className={timeTextClass}>{slot.time}</span>
                                                    {statusElement}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <p className="text-xs font-normal leading-4 text-[#838383] pt-1">
                                        All times are in IST (GMT +5:30)
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col space-y-3 pt-3">
                                <h3 className="text-lg font-medium leading-[22px] text-[#161616]">
                                    About
                                </h3>

                                <div className="bg-[#EEEEEE] px-3 py-2 rounded-md">
                                    <p className="text-xs font-normal leading-4 text-[#6C6C6C]">
                                        Location: {detail.location} · Duration: {detail.duration}. Certified guides and safety briefing included.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-1">
                    {selectedSlot && selectedSlotRemaining > 0 ? (
                        <BookingSummary
                            key={selectedSlot._id || selectedSlot.time}
                            experiencePrice={detail.price}
                            maxQuantity={selectedSlotRemaining}
                            onConfirm={handleBookNow}
                        />
                    ) : (
                        <div className="p-6 rounded-xl shadow-md text-center text-[#6C6C6C]">
                            Kindly select an available slot above to proceed to booking summary.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DetailsPage;
