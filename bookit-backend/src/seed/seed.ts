import dotenv from 'dotenv';
import connectDB from '../config/db';
import Booking from '../models/BookingModel';
import Experience from '../models/ExperienceModel';
import { buildSeedExperiences } from './seedData';

dotenv.config();

const importData = async () => {
    await connectDB();
    try {
        await Booking.deleteMany({});
        await Experience.deleteMany({});
        await Experience.insertMany(buildSeedExperiences());

        console.log('Data imported successfully.');
        process.exit(0);
    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Data import failure: ${errorMessage}`);
        process.exit(1);
    }
};

importData();
