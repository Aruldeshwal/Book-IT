import React, { useState } from 'react';
import { TAX_RATE, formatCurrency, roundCurrency } from '../utils/formatters';

interface BookingSummaryProps {
    experiencePrice: number;
    maxQuantity: number;
    onConfirm: (quantity: number, subtotal: number, taxes: number, total: number) => void;
}

const BookingSummary: React.FC<BookingSummaryProps> = ({ experiencePrice, maxQuantity, onConfirm }) => {
    const safeMaxQuantity = Math.max(1, maxQuantity);
    const [quantity, setQuantity] = useState(1);

    const effectiveQuantity = Math.min(quantity, safeMaxQuantity);
    const subtotal = roundCurrency(experiencePrice * effectiveQuantity);
    const taxes = roundCurrency(subtotal * TAX_RATE);
    const total = roundCurrency(subtotal + taxes);

    const lightGrayText = '#656565';
    const borderGray = '#C9C9C9';

    const handleQuantityChange = (delta: 1 | -1) => {
        setQuantity((prev) => Math.min(safeMaxQuantity, Math.max(1, prev + delta)));
    };

    return (
        <div className="flex flex-col rounded-xl p-6 space-y-6 bg-[#EFEFEF]">
            <div className="flex flex-col space-y-4 w-full">
                <div className="flex flex-col space-y-4">
                    <div className="flex justify-between items-center h-5">
                        <span className="text-base font-normal" style={{ color: lightGrayText }}>
                            Starts at
                        </span>
                        <span className="text-lg font-normal text-dark-text leading-snug">
                            {formatCurrency(experiencePrice)}
                        </span>
                    </div>

                    <div className="flex justify-between items-center h-5">
                        <span className="text-base font-normal" style={{ color: lightGrayText }}>
                            Quantity
                        </span>

                        <div className="flex items-center space-x-2.5">
                            <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => handleQuantityChange(-1)}
                                disabled={effectiveQuantity <= 1}
                                className="w-4 h-4 rounded-sm border flex items-center justify-center text-dark-text disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                                style={{ borderColor: borderGray }}
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <rect x="0.2" y="0.2" width="15.6" height="15.6" stroke="#C9C9C9" strokeWidth="0.4" />
                                    <path d="M12.6668 8.66533H3.3335V7.332H12.6668V8.66533Z" fill="#161616" />
                                </svg>
                            </button>

                            <span className="text-xs font-normal text-dark-text min-w-[1ch] text-center">
                                {effectiveQuantity}
                            </span>

                            <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => handleQuantityChange(1)}
                                disabled={effectiveQuantity >= safeMaxQuantity}
                                className="w-4 h-4 rounded-sm border flex items-center justify-center text-dark-text disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                                style={{ borderColor: borderGray }}
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <rect x="0.2" y="0.2" width="15.6" height="15.6" stroke="#C9C9C9" strokeWidth="0.4" />
                                    <path d="M7.3335 8.66666H3.3335V7.33333H7.3335V3.33333H8.66683V7.33333H12.6668V8.66666H8.66683V12.6667H7.3335V8.66666Z" fill="#161616" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <div className="flex justify-between items-center h-5">
                        <span className="text-base font-normal" style={{ color: lightGrayText }}>
                            Subtotal
                        </span>
                        <span className="text-sm font-normal text-dark-text leading-tight">
                            {formatCurrency(subtotal, 2)}
                        </span>
                    </div>

                    <div className="flex justify-between items-center h-5">
                        <span className="text-base font-normal" style={{ color: lightGrayText }}>
                            Taxes (6%)
                        </span>
                        <span className="text-sm font-normal text-dark-text leading-tight">
                            {formatCurrency(taxes, 2)}
                        </span>
                    </div>
                </div>

                <div className="h-px w-full bg-[#D9D9D9]" />

                <div className="flex justify-between items-center h-6">
                    <span className="text-xl font-medium text-dark-text leading-snug">
                        Total
                    </span>
                    <span className="text-xl font-medium text-dark-text leading-snug">
                        {formatCurrency(total, 2)}
                    </span>
                </div>
            </div>

            <button
                type="button"
                onClick={() => onConfirm(effectiveQuantity, subtotal, taxes, total)}
                className="w-full bg-[#FFD643] hover:bg-[#FFC000] h-11 flex justify-center items-center rounded-md text-base font-medium transition duration-200 text-[#161616] cursor-pointer"
            >
                Confirm
            </button>
        </div>
    );
};

export default BookingSummary;
