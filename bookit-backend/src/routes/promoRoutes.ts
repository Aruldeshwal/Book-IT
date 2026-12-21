import express from 'express';
import { evaluatePromoCode } from '../utils/pricing';

const router = express.Router();

// POST /api/promo/validate - Validate promo codes
router.post('/validate', (req, res) => {
    const { code, originalPrice } = req.body ?? {};

    if (typeof code !== 'string' || code.trim().length === 0) {
        return res.status(400).json({ message: 'A valid promo code is required.' });
    }

    if (typeof originalPrice !== 'number' || !Number.isFinite(originalPrice) || originalPrice < 0) {
        return res.status(400).json({ message: 'A valid non-negative originalPrice is required.' });
    }

    const result = evaluatePromoCode(code, originalPrice);
    if (!result) {
        return res.status(404).json({ message: 'This promo code is not recognized.' });
    }

    return res.json(result);
});

export default router;
