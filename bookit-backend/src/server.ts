import dotenv from 'dotenv';
import connectDB from './config/db';
import { createApp } from './app';
import { ensureUpcomingSeedSlots } from './seed/seedData';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();
    await ensureUpcomingSeedSlots();
    const app = createApp();
    app.listen(PORT, () => console.log(`Server is operating on port ${PORT}.`));
};

startServer();
