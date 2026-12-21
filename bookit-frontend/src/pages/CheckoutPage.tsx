import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Calendar, Check, ChevronLeft, Clock, ShieldCheck, Tag, Users } from 'lucide-react';
import { createBooking, fetchExperienceDetails, validatePromoCode } from '../api/apiService';
import type { CheckoutBookingData } from '../api/apiService';
import {
    TAX_RATE,
    formatCurrency,
    formatUtcDateDisplay,
    generateIdempotencyKey,
    isSlotInPast,
    roundCurrency,
    toUtcDateKey,
} from '../utils/formatters';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const parseStoredBookingData = (locationState: unknown): CheckoutBookingData | null => {
    const candidate =
        locationState && typeof locationState === 'object'
            ? (locationState as Partial<CheckoutBookingData>)
            : (() => {
                  const stored = sessionStorage.getItem('bookingData');
                  if (!stored) return null;
                  try {
                      return JSON.parse(stored) as Partial<CheckoutBookingData>;
                  } catch {
                      return null;
                  }
              })();

    if (
        !candidate ||
        !candidate.experienceId ||
        !candidate.selectedSlot?.date ||
        !candidate.selectedSlot?.time ||
        typeof candidate.quantity !== 'number' ||
        typeof candidate.finalPrice !== 'number'
    ) {
        return null;
    }

    const computedSubtotal =
        typeof candidate.subtotal === 'number'
            ? candidate.subtotal
            : roundCurrency((candidate.originalPrice ?? 0) * candidate.quantity);
    const computedTaxes =
        typeof candidate.taxes === 'number'
            ? candidate.taxes
            : roundCurrency(computedSubtotal * TAX_RATE);

    return {
        experienceId: candidate.experienceId,
        experienceTitle: candidate.experienceTitle || 'Experience',
        originalPrice: candidate.originalPrice ?? 0,
        quantity: candidate.quantity,
        subtotal: computedSubtotal,
        taxes: computedTaxes,
        finalPrice: candidate.finalPrice,
        selectedSlot: candidate.selectedSlot,
        idempotencyKey: candidate.idempotencyKey || generateIdempotencyKey(),
    };
};

const CheckoutPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const initialDataRef = useRef<CheckoutBookingData | null>(parseStoredBookingData(location.state));
    const initialData = initialDataRef.current;

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        promoCode: '',
    });

    const [priceSummary, setPriceSummary] = useState({
        originalPrice: initialData?.finalPrice || 0,
        discountAmount: 0,
        finalPrice: initialData?.finalPrice || 0,
        promoCodeUsed: '',
    });

    const [validationMsg, setValidationMsg] = useState('');
    const [slotUnavailableMsg, setSlotUnavailableMsg] = useState<string | null>(null);
    const [promoLoading, setPromoLoading] = useState(false);
    const [bookingLoading, setBookingLoading] = useState(false);
    const [agreedToTerms, setAgreedToTerms] = useState(false);

    useEffect(() => {
        if (!initialData) {
            navigate('/');
            return;
        }

        let cancelled = false;
        const targetDateKey = toUtcDateKey(initialData.selectedSlot.date);

        fetchExperienceDetails(initialData.experienceId)
            .then((exp) => {
                if (cancelled) return;
                const matchingSlot = exp.slots.find(
                    (s) => toUtcDateKey(s.date) === targetDateKey && s.time === initialData.selectedSlot.time
                );

                if (!matchingSlot) {
                    setSlotUnavailableMsg('The selected slot is no longer available.');
                    return;
                }
                if (isSlotInPast(matchingSlot.date, matchingSlot.time)) {
                    setSlotUnavailableMsg('The selected slot start time has already passed.');
                    return;
                }
                const remaining = matchingSlot.capacity - matchingSlot.bookedCount;
                if (!matchingSlot.isAvailable || remaining < 1) {
                    setSlotUnavailableMsg('This slot just sold out.');
                    return;
                }
                if (initialData.quantity > remaining) {
                    setSlotUnavailableMsg(
                        `Only ${remaining} spot(s) remain for this slot (you requested ${initialData.quantity}).`
                    );
                }
            })
            .catch(() => {
                // Backend still enforces capacity at submit time.
            });

        return () => {
            cancelled = true;
        };
    }, [initialData, navigate]);

    const isFormValid =
        !slotUnavailableMsg &&
        formData.name.trim().length >= 2 &&
        EMAIL_REGEX.test(formData.email.trim()) &&
        agreedToTerms;

    const resetPromoDiscount = () => {
        if (!initialData) return;
        setPriceSummary({
            originalPrice: initialData.finalPrice,
            discountAmount: 0,
            finalPrice: initialData.finalPrice,
            promoCodeUsed: '',
        });
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));

        if (name === 'promoCode' && (priceSummary.promoCodeUsed || validationMsg)) {
            resetPromoDiscount();
            setValidationMsg('');
        }
    };

    const handleClearPromo = () => {
        setFormData((prev) => ({ ...prev, promoCode: '' }));
        resetPromoDiscount();
        setValidationMsg('');
    };

    const handlePromoValidation = async () => {
        if (!initialData) return;

        const trimmedCode = formData.promoCode.trim();
        if (!trimmedCode) {
            setValidationMsg('Please enter a promo code.');
            resetPromoDiscount();
            return;
        }

        setPromoLoading(true);
        try {
            const result = await validatePromoCode(trimmedCode, priceSummary.originalPrice);

            if (result.isValid) {
                setPriceSummary((prev) => ({
                    ...prev,
                    discountAmount: result.discountAmount,
                    finalPrice: result.finalPrice,
                    promoCodeUsed: result.promoCode || trimmedCode.toUpperCase(),
                }));
                setValidationMsg(`Success! Discount of ${formatCurrency(result.discountAmount, 2)} applied.`);
            } else {
                setValidationMsg(result.message || 'Invalid promo code.');
                resetPromoDiscount();
            }
        } catch (error: unknown) {
            const msg = axios.isAxiosError(error)
                ? error.response?.data?.message || 'Unable to validate promo code.'
                : 'Unable to validate promo code.';
            setValidationMsg(msg);
            resetPromoDiscount();
        } finally {
            setPromoLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isFormValid || !initialData || bookingLoading) {
            return;
        }

        setBookingLoading(true);

        const bookingPayload = {
            experienceId: initialData.experienceId,
            slotDate: initialData.selectedSlot.date,
            slotTime: initialData.selectedSlot.time,
            userName: formData.name.trim(),
            userEmail: formData.email.trim(),
            finalPrice: priceSummary.finalPrice,
            promoCodeUsed: priceSummary.promoCodeUsed || undefined,
            quantity: initialData.quantity,
        };

        try {
            const confirmation = await createBooking(bookingPayload, initialData.idempotencyKey);
            sessionStorage.removeItem('bookingData');
            navigate(`/result/${confirmation.bookingId}`, { state: { success: true, confirmation } });
        } catch (error: unknown) {
            const msg = axios.isAxiosError(error)
                ? error.response?.data?.message || 'A booking failure has occurred.'
                : 'A booking failure has occurred.';
            navigate('/result', { state: { success: false, message: msg } });
        } finally {
            setBookingLoading(false);
        }
    };

    if (!initialData) {
        return <div className="text-center p-8 text-lg text-stone-600">Redirecting to experiences...</div>;
    }

    const formattedDate = formatUtcDateDisplay(initialData.selectedSlot.date);

    return (
        <div className="space-y-6 pb-8">
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-[#18181B] hover:bg-amber-50 transition cursor-pointer"
            >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to details</span>
            </button>

            <div>
                <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold text-[#18181B]">
                    Confirm &amp; Pay
                </h1>
                <p className="text-sm text-stone-500 mt-1">
                    Enter your guest details to lock in your spot.
                </p>
            </div>

            {slotUnavailableMsg && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium">{slotUnavailableMsg}</span>
                    <Link
                        to={`/experience/${initialData.experienceId}`}
                        className="min-h-[40px] inline-flex items-center px-4 bg-red-600 text-white rounded-xl text-xs font-semibold hover:bg-red-700 transition"
                    >
                        Choose Another Slot
                    </Link>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
                {/* Guest Information Form */}
                <div className="lg:col-span-2 bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-7 shadow-2xs order-1">
                    <form id="checkout-form" onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                            <div className="space-y-1.5">
                                <label htmlFor="name" className="block text-sm font-semibold text-[#18181B]">
                                    Full name
                                </label>
                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    minLength={2}
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    placeholder="e.g. Aarav Sharma"
                                    className="w-full min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl px-4 text-sm text-[#18181B] placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 transition"
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label htmlFor="email" className="block text-sm font-semibold text-[#18181B]">
                                    Email address
                                </label>
                                <input
                                    type="email"
                                    id="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    placeholder="you@example.com"
                                    className="w-full min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl px-4 text-sm text-[#18181B] placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 transition"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="promoCode" className="flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
                                <Tag className="w-3.5 h-3.5 text-amber-600" />
                                <span>Promo code (optional)</span>
                            </label>
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                                <input
                                    type="text"
                                    id="promoCode"
                                    name="promoCode"
                                    value={formData.promoCode}
                                    onChange={handleInputChange}
                                    placeholder="Try SAVE10 or FLAT100"
                                    className="flex-1 min-w-[180px] min-h-[44px] bg-stone-50 border border-stone-200 rounded-xl px-4 text-sm text-[#18181B] placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200/60 transition"
                                />

                                <button
                                    type="button"
                                    onClick={handlePromoValidation}
                                    disabled={promoLoading || bookingLoading}
                                    className="min-h-[44px] bg-[#18181B] text-white px-5 rounded-xl text-sm font-semibold hover:bg-stone-800 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {promoLoading ? 'Checking...' : 'Apply'}
                                </button>

                                {priceSummary.promoCodeUsed && (
                                    <button
                                        type="button"
                                        onClick={handleClearPromo}
                                        disabled={promoLoading || bookingLoading}
                                        className="min-h-[44px] bg-stone-100 text-[#18181B] px-4 rounded-xl text-sm font-semibold hover:bg-stone-200 transition cursor-pointer"
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>

                            {validationMsg && (
                                <p className={`text-xs font-medium pt-1 ${priceSummary.discountAmount > 0 ? 'text-green-700' : 'text-red-600'}`}>
                                    {validationMsg}
                                </p>
                            )}
                        </div>

                        <label htmlFor="terms" className="flex items-start gap-3 pt-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                id="terms"
                                checked={agreedToTerms}
                                onChange={() => setAgreedToTerms((prev) => !prev)}
                                className="sr-only"
                            />
                            <div
                                className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                    agreedToTerms
                                        ? 'bg-[#FFD643] border-amber-500 text-[#18181B]'
                                        : 'bg-white border-stone-300'
                                }`}
                            >
                                {agreedToTerms && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>

                            <span className="text-xs sm:text-sm text-stone-600 leading-snug">
                                I agree to the experience terms, safety briefing guidelines, and cancellation policy.
                            </span>
                        </label>

                        <div className="bg-[#FEF7DC]/70 border border-amber-200/70 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-stone-700">
                            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Instant confirmation with verified slot reservation and free pre-slot cancellation.</span>
                        </div>

                        <button
                            type="submit"
                            disabled={!isFormValid || bookingLoading}
                            className="w-full lg:hidden min-h-[48px] bg-[#FFD643] hover:bg-[#F5C316] rounded-xl text-base font-semibold text-[#18181B] shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {bookingLoading ? 'Processing...' : `Pay ${formatCurrency(priceSummary.finalPrice, 2)}`}
                        </button>
                    </form>
                </div>

                {/* Order Summary Card */}
                <div className="lg:col-span-1 bg-white border border-amber-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 order-2 lg:sticky lg:top-28">
                    <h2 className="font-[var(--font-display)] text-lg font-bold text-[#18181B] border-b border-stone-100 pb-3">
                        Order Summary
                    </h2>

                    <div className="space-y-3 text-sm">
                        <p className="font-semibold text-base text-[#18181B]">{initialData.experienceTitle}</p>

                        <div className="bg-[#FFFDF5] border border-amber-100 rounded-xl p-3.5 space-y-2 text-xs sm:text-sm text-stone-700">
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-stone-500">
                                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                                    Date
                                </span>
                                <span className="font-medium text-[#18181B]">{formattedDate}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-stone-500">
                                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                                    Time
                                </span>
                                <span className="font-medium text-[#18181B]">{initialData.selectedSlot.time}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-stone-500">
                                    <Users className="w-3.5 h-3.5 text-amber-600" />
                                    Guests
                                </span>
                                <span className="font-medium text-[#18181B]">{initialData.quantity}</span>
                            </div>
                        </div>

                        <div className="space-y-2 pt-1">
                            <div className="flex justify-between items-center">
                                <span className="text-stone-500">Subtotal</span>
                                <span className="font-medium text-[#18181B]">
                                    {formatCurrency(initialData.subtotal, 2)}
                                </span>
                            </div>

                            <div className="flex justify-between items-center">
                                <span className="text-stone-500">Taxes &amp; fees (6%)</span>
                                <span className="font-medium text-[#18181B]">
                                    {formatCurrency(initialData.taxes, 2)}
                                </span>
                            </div>

                            <div className="flex justify-between items-center">
                                <span className="text-stone-500">Discount</span>
                                <span className={`font-medium ${priceSummary.discountAmount > 0 ? 'text-green-700' : 'text-[#18181B]'}`}>
                                    -{formatCurrency(priceSummary.discountAmount, 2)}
                                </span>
                            </div>
                        </div>

                        <div className="h-px w-full bg-stone-100" />

                        <div className="flex justify-between items-center pt-1">
                            <span className="text-base font-semibold text-[#18181B]">Total</span>
                            <span className="text-xl font-bold text-[#18181B]">
                                {formatCurrency(priceSummary.finalPrice, 2)}
                            </span>
                        </div>
                    </div>

                    <button
                        type="submit"
                        form="checkout-form"
                        disabled={!isFormValid || bookingLoading}
                        className="hidden lg:block w-full min-h-[48px] bg-[#FFD643] hover:bg-[#F5C316] rounded-xl text-base font-semibold text-[#18181B] shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {bookingLoading ? 'Processing...' : `Pay and Confirm ${formatCurrency(priceSummary.finalPrice, 2)}`}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;
