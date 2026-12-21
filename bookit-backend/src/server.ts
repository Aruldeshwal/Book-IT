import dotenv from 'dotenv';
import connectDB from './config/db';
import { createApp } from './app';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();
    const app = createApp();
    app.listen(PORT, () => console.log(`Server is operating on port ${PORT}.`));
};

startServer();
