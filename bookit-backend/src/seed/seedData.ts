import Experience, { ISlot } from '../models/ExperienceModel';
import { getFutureUtcDate, isSlotInPast } from '../utils/dateUtils';

export const buildSeedExperiences = () => [
    {
        title: 'The Kayaking Expedition',
        description:
            'A serene paddle through lush mangroves and hidden creeks. Certified guide and all safety gear included. Experience the quiet majesty of the backwaters.',
        price: 999.0,
        duration: '4 hours',
        location: 'Udupi, Karnataka',
        image: '/images/Kayaking.png',
        slots: [
            { date: getFutureUtcDate(3), time: '07:00 AM', capacity: 8, bookedCount: 4, isAvailable: true },
            { date: getFutureUtcDate(3), time: '09:00 AM', capacity: 8, bookedCount: 6, isAvailable: true },
            { date: getFutureUtcDate(4), time: '07:00 AM', capacity: 8, bookedCount: 8, isAvailable: false },
            { date: getFutureUtcDate(5), time: '08:00 AM', capacity: 10, bookedCount: 0, isAvailable: true },
        ] as ISlot[],
    },
    {
        title: 'Nandi Hills Sunrise Trek',
        description:
            'Witness a spectacular dawn from the historic Nandi Hills. Includes transport, breakfast, and professional trekking leadership. An invigorating start to the day.',
        price: 899.0,
        duration: '6 hours',
        location: 'Bangalore',
        image: '/images/NandiHills.png',
        slots: [
            { date: getFutureUtcDate(10), time: '04:00 AM', capacity: 15, bookedCount: 1, isAvailable: true },
            { date: getFutureUtcDate(10), time: '05:00 AM', capacity: 15, bookedCount: 0, isAvailable: true },
            { date: getFutureUtcDate(11), time: '04:00 AM', capacity: 15, bookedCount: 15, isAvailable: false },
        ] as ISlot[],
    },
    {
        title: 'Boat Cruise Sunset Safari',
        description:
            'A luxury cruise to view coastal wildlife and the magnificent sunset over the Arabian Sea. Refreshments provided. Elegance on the high seas.',
        price: 1899.0,
        duration: '3 hours',
        location: 'Sunderban',
        image: '/images/BoatCruise.png',
        slots: [
            { date: getFutureUtcDate(7), time: '04:30 PM', capacity: 20, bookedCount: 5, isAvailable: true },
            { date: getFutureUtcDate(8), time: '05:00 PM', capacity: 20, bookedCount: 0, isAvailable: true },
        ] as ISlot[],
    },
    {
        title: 'Bungee Jumping Thrill',
        description:
            "Experience the ultimate adrenaline rush from India's highest jump point. Safety inspected and certified by international standards. Courage required.",
        price: 3499.0,
        duration: '2 hours',
        location: 'Manali',
        image: '/images/BungeeJumping.png',
        slots: [
            { date: getFutureUtcDate(14), time: '11:00 AM', capacity: 5, bookedCount: 0, isAvailable: true },
            { date: getFutureUtcDate(15), time: '12:00 PM', capacity: 5, bookedCount: 1, isAvailable: true },
        ] as ISlot[],
    },
    {
        title: 'Aromatic Coffee Trail Walk',
        description:
            'A guided walk through lush coffee plantations. Learn about the bean-to-cup process and enjoy fresh brews. A sensory delight.',
        price: 750.0,
        duration: '3 hours',
        location: 'Coorg, Karnataka',
        image: '/images/CoffeeTrail.png',
        slots: [
            { date: getFutureUtcDate(6), time: '10:00 AM', capacity: 12, bookedCount: 2, isAvailable: true },
            { date: getFutureUtcDate(13), time: '02:00 PM', capacity: 12, bookedCount: 10, isAvailable: true },
        ] as ISlot[],
    },
    {
        title: 'Silent Forest Overnight Camping',
        description:
            'Spend a night under the stars deep within a protected forest. Includes dinner, bonfire, and guided nature interpretation. Pure tranquility.',
        price: 1599.0,
        duration: '2 days',
        location: 'Wayanad, Kerala',
        image: '/images/Forest.png',
        slots: [
            { date: getFutureUtcDate(18), time: '03:00 PM', capacity: 15, bookedCount: 7, isAvailable: true },
            { date: getFutureUtcDate(25), time: '03:00 PM', capacity: 15, bookedCount: 15, isAvailable: false },
        ] as ISlot[],
    },
    {
        title: 'White Water River Rafting',
        description:
            'Navigate class III and IV rapids on a thrilling river journey. All gear and professional raft masters are provided. Get ready for an adventure!',
        price: 1200.0,
        duration: '3 hours',
        location: 'Rishikesh, Uttarakhand',
        image: '/images/River.png',
        slots: [
            { date: getFutureUtcDate(20), time: '09:30 AM', capacity: 25, bookedCount: 3, isAvailable: true },
            { date: getFutureUtcDate(21), time: '11:00 AM', capacity: 25, bookedCount: 0, isAvailable: true },
        ] as ISlot[],
    },
    {
        title: 'Desert Sunrise Camel Safari',
        description:
            'Experience the magic of a desert sunrise from atop a camel. A traditional Rajasthani breakfast is included. An unforgettable cultural trek.',
        price: 1050.0,
        duration: '5 hours',
        location: 'Jaisalmer, Rajasthan',
        image: '/images/Sunrise.png',
        slots: [
            { date: getFutureUtcDate(22), time: '04:00 AM', capacity: 18, bookedCount: 8, isAvailable: true },
            { date: getFutureUtcDate(29), time: '04:00 AM', capacity: 18, bookedCount: 1, isAvailable: true },
        ] as ISlot[],
    },
];

const MS_PER_DAY = 86_400_000;

/**
 * Ensures the catalogue is populated on empty databases and refreshes expired demo slots
 * when every slot on an experience has fallen into the past.
 */
export const ensureUpcomingSeedSlots = async (now: Date = new Date()): Promise<void> => {
    const count = await Experience.countDocuments();
    if (count === 0) {
        await Experience.insertMany(buildSeedExperiences());
        console.log('Seeded initial experiences catalogue.');
        return;
    }

    const experiences = await Experience.find();
    for (const exp of experiences) {
        if (!exp.slots || exp.slots.length === 0) continue;
        const hasUpcoming = exp.slots.some((slot) => !isSlotInPast(slot.date, slot.time, now));
        if (hasUpcoming) continue;

        const earliestTime = Math.min(...exp.slots.map((s) => new Date(s.date).getTime()));
        const baseFutureMs = getFutureUtcDate(3, now).getTime();

        for (const slot of exp.slots) {
            const offsetDays = Math.max(
                0,
                Math.round((new Date(slot.date).getTime() - earliestTime) / MS_PER_DAY)
            );
            slot.date = new Date(baseFutureMs + offsetDays * MS_PER_DAY);
        }
        await exp.save();
    }
};
