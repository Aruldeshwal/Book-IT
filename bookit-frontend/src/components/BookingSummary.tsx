import React, { useState } from 'react';
import { Calendar, Clock, Minus, Plus } from 'lucide-react';
import { TAX_RATE, formatCurrency, roundCurrency } from '../utils/formatters';

interface BookingSummaryProps {
    experiencePrice: number;
    maxQuantity: number;
    selectedDateLabel?: string;
    selectedTime?: string;
    onConfirm: (quantity: number, subtotal: number, taxes: number, total: number) => void;
}

const BookingSummary: React.FC<BookingSummaryProps> = ({
    experiencePrice,
    maxQuantity,
    selectedDateLabel,
    selectedTime,
    onConfirm,
}) => {
    const safeMaxQuantity = Math.max(1, maxQuantity);
    const [quantity, setQuantity] = useState(1);

    const effectiveQuantity = Math.min(quantity, safeMaxQuantity);
    const subtotal = roundCurrency(experiencePrice * effectiveQuantity);
    const taxes = roundCurrency(subtotal * TAX_RATE);
    const total = roundCurrency(subtotal + taxes);

    const handleQuantityChange = (delta: 1 | -1) => {
        setQuantity((prev) => Math.min(safeMaxQuantity, Math.max(1, prev + delta)));
    };

    return (
        <div className="bg-white border border-amber-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
                <div>
                    <span className="text-xs font-medium uppercase tracking-wide text-stone-400">
                        Price per guest
                    </span>
                    <div className="text-2xl font-bold text-[#18181B]">
                        {formatCurrency(experiencePrice)}
                    </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FEF7DC] border border-amber-200 text-xs font-semibold text-amber-900">
                    {safeMaxQuantity} spot{safeMaxQuantity === 1 ? '' : 's'} left
                </span>
            </div>

            {(selectedDateLabel || selectedTime) && (
                <div className="bg-[#FFFDF5] border border-amber-100 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs font-medium text-stone-700">
                    {selectedDateLabel && (
                        <span className="inline-flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-amber-600" />
                            {selectedDateLabel}
                        </span>
                    )}
                    {selectedTime && (
                        <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            {selectedTime}
                        </span>
                    )}
                </div>
            )}

            <div className="space-y-3.5 text-sm">
                <div className="flex justify-between items-center">
                    <span className="text-stone-600 font-medium">Guests</span>
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => handleQuantityChange(-1)}
                            disabled={effectiveQuantity <= 1}
                            className="w-11 h-11 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition"
                        >
                            <Minus className="w-4 h-4" />
                        </button>

                        <span className="text-base font-semibold text-[#18181B] min-w-[2ch] text-center">
                            {effectiveQuantity}
                        </span>

                        <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => handleQuantityChange(1)}
                            disabled={effectiveQuantity >= safeMaxQuantity}
                            className="w-11 h-11 rounded-xl border border-stone-200 bg-stone-50 hover:bg-amber-50 hover:border-amber-300 flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition"
                        >
                            <Plus className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="flex justify-between items-center">
                    <span className="text-stone-500">Subtotal</span>
                    <span className="font-medium text-[#18181B]">{formatCurrency(subtotal, 2)}</span>
                </div>

                <div className="flex justify-between items-center">
                    <span className="text-stone-500">Taxes &amp; fees (6%)</span>
                    <span className="font-medium text-[#18181B]">{formatCurrency(taxes, 2)}</span>
                </div>
            </div>

            <div className="h-px w-full bg-stone-100" />

            <div className="flex justify-between items-center">
                <span className="text-base font-semibold text-[#18181B]">Total</span>
                <span className="text-xl font-bold text-[#18181B]">{formatCurrency(total, 2)}</span>
            </div>

            <button
                type="button"
                onClick={() => onConfirm(effectiveQuantity, subtotal, taxes, total)}
                className="w-full min-h-[48px] bg-[#FFD643] hover:bg-[#F5C316] active:scale-[0.99] rounded-xl text-base font-semibold text-[#18181B] shadow-xs transition cursor-pointer"
            >
                Continue to Checkout
            </button>
        </div>
    );
};

export default BookingSummary;
