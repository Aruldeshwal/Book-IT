import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { createBooking, fetchExperienceDetails, validatePromoCode } from '../api/apiService';
import type { CheckoutBookingData } from '../api/apiService';
import { ChevronLeft } from 'lucide-react';
import {
    TAX_RATE,
    formatCurrency,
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

const CheckboxIcon = ({ checked }: { checked: boolean }) => (
    <svg
        width="16"
        height="16"
        viewBox="0 0 12 12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`flex-none ${checked ? 'opacity-100' : 'opacity-0'}`}
    >
        <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M1.33333 0C0.979711 0 0.640573 0.140476 0.390524 0.390524C0.140476 0.640573 0 0.979711 0 1.33333V10.6667C0 11.0203 0.140476 11.3594 0.390524 11.6095C0.640573 11.8595 0.979711 12 1.33333 12H10.6667C11.0203 12 11.3594 11.8595 11.6095 11.6095C11.8595 11.3594 12 11.0203 12 10.6667V1.33333C12 0.979711 11.8595 0.640573 11.6095 0.390524C11.3594 0.140476 11.0203 0 10.6667 0H1.33333ZM9.3 4.53067C9.42509 4.40566 9.49541 4.23608 9.49547 4.05924C9.49553 3.88239 9.42534 3.71276 9.30033 3.58767C9.17533 3.46257 9.00575 3.39226 8.8289 3.3922C8.65206 3.39214 8.48243 3.46233 8.35733 3.58733L5.05733 6.88733L3.64333 5.47333C3.58144 5.41139 3.50795 5.36225 3.42706 5.32871C3.34617 5.29517 3.25947 5.2779 3.1719 5.27787C2.99506 5.2778 2.82543 5.34799 2.70033 5.473C2.57524 5.59801 2.50493 5.76758 2.50487 5.94443C2.5048 6.12128 2.57499 6.29091 2.7 6.416L4.53867 8.25467C4.60677 8.3228 4.68763 8.37685 4.77662 8.41372C4.86561 8.4506 4.961 8.46958 5.05733 8.46958C5.15367 8.46958 5.24905 8.4506 5.33805 8.41372C5.42704 8.37685 5.5079 8.3228 5.576 8.25467L9.3 4.53067Z"
            fill="#161616"
        />
    </svg>
);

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
                    setSlotUnavailableMsg(`Only ${remaining} spot(s) remain for this slot (you requested ${initialData.quantity}).`);
                }
            })
            .catch(() => {
                // Non-blocking: backend still enforces capacity at submit time.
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
        return <div className="text-center p-8 text-lg">Redirecting to experiences...</div>;
    }

    const formattedDate = toUtcDateKey(initialData.selectedSlot.date);

    return (
        <div className="font-sans text-[#161616] pb-10 px-2 md:px-8">
            <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex items-center space-x-2 mb-8 mt-2 cursor-pointer hover:opacity-80 transition"
            >
                <ChevronLeft size={20} />
                <span className="text-sm font-medium text-[#161616] leading-[18px]">
                    Checkout
                </span>
            </button>

            {slotUnavailableMsg && (
                <div className="mb-6 p-4 rounded-xl bg-[#FFD6D6] border border-red-300 text-red-800 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium">{slotUnavailableMsg}</span>
                    <Link
                        to={`/experience/${initialData.experienceId}`}
                        className="px-3 py-1.5 bg-red-700 text-white rounded-md text-xs font-medium hover:opacity-90"
                    >
                        Choose Another Slot
                    </Link>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 flex flex-col p-4 sm:p-6 rounded-xl order-1 bg-[#EFEFEF]">
                    <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                        <div className="flex flex-col md:flex-row space-y-4 md:space-y-0 md:space-x-6">
                            <div className="flex-1 flex flex-col space-y-1 sm:space-y-2">
                                <label htmlFor="name" className="text-sm font-normal leading-[18px] text-[#5B5B5B]">
                                    Full name
                                </label>
                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    minLength={2}
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    placeholder="Your name"
                                    className="w-full bg-[#DDDDDD] rounded-md px-4 h-[42px] text-sm placeholder-[#727272] focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                                    required
                                />
                            </div>

                            <div className="flex-1 flex flex-col space-y-1 sm:space-y-2">
                                <label htmlFor="email" className="text-sm font-normal leading-[18px] text-[#5B5B5B]">
                                    Email
                                </label>
                                <input
                                    type="email"
                                    id="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    placeholder="Your email"
                                    className="w-full bg-[#DDDDDD] rounded-md px-4 h-[42px] text-sm placeholder-[#727272] focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                                    required
                                />
                            </div>
                        </div>

                        <div className="flex items-end space-x-2 sm:space-x-3">
                            <div className="grow">
                                <label htmlFor="promoCode" className="block text-sm font-normal leading-[18px] mb-1 sm:mb-2 text-[#5B5B5B]">
                                    Promo Code
                                </label>
                                <input
                                    type="text"
                                    id="promoCode"
                                    name="promoCode"
                                    value={formData.promoCode}
                                    onChange={handleInputChange}
                                    placeholder="Promo code (e.g. SAVE10, FLAT100)"
                                    className="w-full bg-[#DDDDDD] rounded-md px-4 h-[42px] text-sm placeholder-[#727272] focus:outline-none focus:ring-1 focus:ring-[#FFD643]"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={handlePromoValidation}
                                disabled={promoLoading || bookingLoading}
                                className="bg-[#161616] text-[#F9F9F9] px-4 rounded-lg h-[42px] text-sm font-medium hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {promoLoading ? 'Validating...' : 'Apply'}
                            </button>

                            {priceSummary.promoCodeUsed && (
                                <button
                                    type="button"
                                    onClick={handleClearPromo}
                                    disabled={promoLoading || bookingLoading}
                                    className="bg-[#DDDDDD] text-[#161616] px-3 rounded-lg h-[42px] text-sm font-medium hover:bg-[#CCCCCC] transition cursor-pointer"
                                >
                                    Remove
                                </button>
                            )}
                        </div>

                        {validationMsg && (
                            <p className={`text-sm ${priceSummary.discountAmount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {validationMsg}
                            </p>
                        )}

                        <label htmlFor="terms" className="flex items-center space-x-2 pt-2 cursor-pointer">
                            <input
                                type="checkbox"
                                id="terms"
                                checked={agreedToTerms}
                                onChange={() => setAgreedToTerms((prev) => !prev)}
                                className="sr-only"
                            />
                            <div className="relative h-4 w-4 rounded-sm border border-[#5B5B5B] flex-none">
                                <div className="absolute inset-0 transition-opacity flex items-center justify-center">
                                    <CheckboxIcon checked={agreedToTerms} />
                                </div>
                            </div>

                            <span className="text-xs font-normal leading-4 text-[#5B5B5B]">
                                I agree to the terms and safety policy
                            </span>
                        </label>

                        <button
                            type="submit"
                            disabled={!isFormValid || bookingLoading}
                            className="w-full lg:hidden bg-[#FFD643] rounded-lg h-11 text-base font-medium text-[#161616] hover:bg-[#FFC000] transition disabled:opacity-50 disabled:cursor-not-allowed mt-4 sm:mt-6 cursor-pointer"
                        >
                            {bookingLoading ? 'Processing...' : `Pay ${formatCurrency(priceSummary.finalPrice, 2)}`}
                        </button>
                    </form>
                </div>

                <div className="lg:col-span-1 p-4 sm:p-6 rounded-xl h-fit flex flex-col space-y-6 order-2 bg-[#EFEFEF]">
                    <div className="flex flex-col space-y-4">
                        <div className="flex flex-col space-y-2.5">
                            <div className="flex justify-between items-start h-auto">
                                <span className="text-base font-normal flex-none pr-4 text-[#656565]">Experience</span>
                                <span
                                    className="text-base font-normal text-[#161616] truncate text-right min-w-0"
                                    title={initialData.experienceTitle}
                                >
                                    {initialData.experienceTitle}
                                </span>
                            </div>

                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Date</span>
                                <span className="text-sm font-normal text-[#161616] leading-tight">{formattedDate}</span>
                            </div>

                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Time</span>
                                <span className="text-sm font-normal text-[#161616] leading-tight">{initialData.selectedSlot.time}</span>
                            </div>

                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Qty</span>
                                <span className="text-sm font-normal text-[#161616] leading-tight">{initialData.quantity}</span>
                            </div>
                        </div>

                        <div className="flex flex-col space-y-2.5 pt-2">
                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Subtotal</span>
                                <span className="text-base font-normal text-[#161616]">
                                    {formatCurrency(initialData.subtotal, 2)}
                                </span>
                            </div>

                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Taxes (6%)</span>
                                <span className="text-sm font-normal text-[#161616] leading-tight">
                                    {formatCurrency(initialData.taxes, 2)}
                                </span>
                            </div>

                            <div className="flex justify-between items-center h-5">
                                <span className="text-base font-normal text-[#656565]">Discount</span>
                                <span className={`text-sm font-normal leading-tight ${priceSummary.discountAmount > 0 ? 'text-green-700' : 'text-[#161616]'}`}>
                                    -{formatCurrency(priceSummary.discountAmount, 2)}
                                </span>
                            </div>
                        </div>

                        <div className="h-px w-full my-1 bg-[#D9D9D9]" />

                        <div className="flex justify-between items-center h-6 pt-1">
                            <span className="text-xl font-medium leading-snug text-[#161616]">Total</span>
                            <span className="text-xl font-medium leading-snug text-[#161616]">
                                {formatCurrency(priceSummary.finalPrice, 2)}
                            </span>
                        </div>
                    </div>

                    <button
                        type="submit"
                        form="checkout-form"
                        disabled={!isFormValid || bookingLoading}
                        className="hidden lg:block bg-[#FFD643] rounded-lg h-11 text-base font-medium text-[#161616] hover:bg-[#FFC000] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {bookingLoading ? 'Processing...' : `Pay and Confirm ${formatCurrency(priceSummary.finalPrice, 2)}`}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;
