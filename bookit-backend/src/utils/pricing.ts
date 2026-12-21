export const TAX_RATE = 0.06;

export type Promo = {
    type: 'percentage' | 'flat';
    value: number;
    description: string;
};

export const PROMO_CODES: Record<string, Promo> = {
    SAVE10: { type: 'percentage', value: 0.10, description: '10% off the total price' },
    FLAT100: { type: 'flat', value: 100, description: 'A stately ₹100 deduction' },
};

export interface PromoValidationResult {
    isValid: boolean;
    discountAmount: number;
    finalPrice: number;
    promoCode: string;
    promoDetails: Promo;
}

export interface OrderPricingResult {
    subtotal: number;
    taxes: number;
    totalBeforeDiscount: number;
    discountAmount: number;
    finalPrice: number;
    promoCodeUsed?: string;
}

export const roundCurrency = (amount: number): number => {
    return Math.round(amount * 100) / 100;
};

/**
 * Validates a promo code against an original price and returns discount details,
 * or null if the promo code is not recognized.
 */
export const evaluatePromoCode = (code: string, originalPrice: number): PromoValidationResult | null => {
    const normalizedCode = code.trim().toUpperCase();
    const promo = PROMO_CODES[normalizedCode];
    if (!promo) {
        return null;
    }

    const rawDiscount = promo.type === 'percentage' ? originalPrice * promo.value : promo.value;
    const clampedPrice = Math.max(0, originalPrice - rawDiscount);
    const effectiveDiscount = Math.min(originalPrice, rawDiscount);

    return {
        isValid: true,
        discountAmount: roundCurrency(effectiveDiscount),
        finalPrice: roundCurrency(clampedPrice),
        promoCode: normalizedCode,
        promoDetails: promo,
    };
};

/**
 * Authoritatively computes booking subtotal, taxes, promo discount, and final price on the server.
 */
export const calculateOrderPricing = (
    unitPrice: number,
    quantity: number,
    promoCode?: string
): OrderPricingResult | { error: string } => {
    const subtotal = roundCurrency(unitPrice * quantity);
    const taxes = roundCurrency(subtotal * TAX_RATE);
    const totalBeforeDiscount = roundCurrency(subtotal + taxes);

    if (promoCode && promoCode.trim().length > 0) {
        const promoResult = evaluatePromoCode(promoCode, totalBeforeDiscount);
        if (!promoResult) {
            return { error: 'This promo code is not recognized.' };
        }
        return {
            subtotal,
            taxes,
            totalBeforeDiscount,
            discountAmount: promoResult.discountAmount,
            finalPrice: promoResult.finalPrice,
            promoCodeUsed: promoResult.promoCode,
        };
    }

    return {
        subtotal,
        taxes,
        totalBeforeDiscount,
        discountAmount: 0,
        finalPrice: totalBeforeDiscount,
    };
};
