import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateOrderPricing, evaluatePromoCode, roundCurrency } from './pricing';

test('roundCurrency rounds to 2 decimal places', () => {
    assert.equal(roundCurrency(10.005), 10.01);
    assert.equal(roundCurrency(59.944), 59.94);
});

test('evaluatePromoCode handles case-insensitivity, whitespace, and clamping', () => {
    const save10 = evaluatePromoCode('  save10 ', 1000);
    assert.ok(save10);
    assert.equal(save10.discountAmount, 100);
    assert.equal(save10.finalPrice, 900);
    assert.equal(save10.promoCode, 'SAVE10');

    const flat100 = evaluatePromoCode('flat100', 50);
    assert.ok(flat100);
    assert.equal(flat100.discountAmount, 50);
    assert.equal(flat100.finalPrice, 0);

    assert.equal(evaluatePromoCode('INVALID', 500), null);
});

test('calculateOrderPricing computes subtotal, 6% tax, and promo discount', () => {
    const noPromo = calculateOrderPricing(999, 2);
    assert.ok(!('error' in noPromo));
    assert.equal(noPromo.subtotal, 1998);
    assert.equal(noPromo.taxes, 119.88);
    assert.equal(noPromo.totalBeforeDiscount, 2117.88);
    assert.equal(noPromo.discountAmount, 0);
    assert.equal(noPromo.finalPrice, 2117.88);

    const withPromo = calculateOrderPricing(999, 2, 'FLAT100');
    assert.ok(!('error' in withPromo));
    assert.equal(withPromo.discountAmount, 100);
    assert.equal(withPromo.finalPrice, 2017.88);
    assert.equal(withPromo.promoCodeUsed, 'FLAT100');

    const invalidPromo = calculateOrderPricing(999, 1, 'NOPE');
    assert.ok('error' in invalidPromo);
});
