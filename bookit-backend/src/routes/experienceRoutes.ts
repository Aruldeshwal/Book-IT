import express from 'express';
import mongoose from 'mongoose';
import Experience from '../models/ExperienceModel';

const router = express.Router();

const escapeRegex = (value: string): string => {
    return value.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
};

// GET /api/experiences - Return experiences with optional search, location, sort, and pagination.
router.get('/', async (req, res) => {
    try {
        const rawSearch = Array.isArray(req.query.search) ? req.query.search[0] : req.query.search;
        const rawLocation = Array.isArray(req.query.location) ? req.query.location[0] : req.query.location;
        const rawSort = Array.isArray(req.query.sort) ? req.query.sort[0] : req.query.sort;
        const rawPaginated = Array.isArray(req.query.paginated) ? req.query.paginated[0] : req.query.paginated;
        const rawPage = Array.isArray(req.query.page) ? req.query.page[0] : req.query.page;
        const rawLimit = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;

        const conditions: Record<string, unknown>[] = [];

        if (typeof rawSearch === 'string' && rawSearch.trim().length > 0) {
            const searchRegex = new RegExp(escapeRegex(rawSearch.trim()), 'i');
            conditions.push({
                $or: [
                    { title: { $regex: searchRegex } },
                    { description: { $regex: searchRegex } },
                    { location: { $regex: searchRegex } },
                ],
            });
        }

        if (typeof rawLocation === 'string' && rawLocation.trim().length > 0 && rawLocation.trim().toLowerCase() !== 'all') {
            const locationRegex = new RegExp(`^${escapeRegex(rawLocation.trim())}$`, 'i');
            conditions.push({ location: { $regex: locationRegex } });
        }

        const query = conditions.length > 0 ? { $and: conditions } : {};

        let sortOption: Record<string, 1 | -1> = { createdAt: 1 };
        if (rawSort === 'price_asc') {
            sortOption = { price: 1 };
        } else if (rawSort === 'price_desc') {
            sortOption = { price: -1 };
        }

        if (rawPaginated === 'true') {
            const page = Math.max(1, parseInt(String(rawPage || '1'), 10) || 1);
            const limit = Math.min(50, Math.max(1, parseInt(String(rawLimit || '8'), 10) || 8));
            const skip = (page - 1) * limit;

            const [items, total, locations] = await Promise.all([
                Experience.find(query)
                    .select('title price duration image location description')
                    .sort(sortOption)
                    .skip(skip)
                    .limit(limit)
                    .lean(),
                Experience.countDocuments(query),
                Experience.distinct('location'),
            ]);

            return res.json({
                items,
                total,
                page,
                limit,
                totalPages: Math.max(1, Math.ceil(total / limit)),
                locations: (locations as string[]).sort(),
            });
        }

        const experiences = await Experience.find(query)
            .select('title price duration image location description')
            .sort(sortOption)
            .lean();

        return res.json(experiences);
    } catch (error) {
        console.error('Search execution error:', error);
        return res.status(500).json({ message: 'Server error occurred during catalogue search.' });
    }
});

// GET /api/experiences/:id - Return details and slot availability.
router.get('/:id', async (req, res) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid experience ID format.' });
    }

    try {
        const experience = await Experience.findById(id);
        if (!experience) {
            return res.status(404).json({ message: 'Experience not found.' });
        }
        return res.json(experience);
    } catch (error) {
        console.error('Fetch experience error:', error);
        return res.status(500).json({ message: 'Server error occurred while fetching experience.' });
    }
});

export default router;
