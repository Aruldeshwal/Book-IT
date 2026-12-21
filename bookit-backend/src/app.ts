import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import experienceRoutes from './routes/experienceRoutes';
import bookingRoutes from './routes/bookingRoutes';
import promoRoutes from './routes/promoRoutes';

const DEFAULT_ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:4173',
    'https://book-it-rosy.vercel.app',
];

export const createApp = () => {
    const app = express();

    const configuredOrigins = (process.env.CORS_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    const allowedOrigins = new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins]);

    const isAllowedOrigin = (origin: string | undefined): boolean => {
        if (!origin) return true;
        return allowedOrigins.has(origin);
    };

    app.use(
        cors({
            origin: (origin, callback) => {
                if (isAllowedOrigin(origin)) {
                    return callback(null, true);
                }
                return callback(new Error(`CORS Policy Error: Origin ${origin} is not allowed by the server.`), false);
            },
            methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
            credentials: true,
        })
    );

    app.use(express.json());

    app.get('/', (_req, res) => {
        res.send('API is running.');
    });

    app.get('/api/health', (_req, res) => {
        const dbReadyState = mongoose.connection.readyState;
        const isHealthy = dbReadyState === 1;
        return res.status(isHealthy ? 200 : 503).json({
            status: isHealthy ? 'ok' : 'degraded',
            dbReadyState,
            timestamp: new Date().toISOString(),
        });
    });

    app.use('/api/experiences', experienceRoutes);
    app.use('/api/bookings', bookingRoutes);
    app.use('/api/promo', promoRoutes);

    app.use('/api', (_req, res) => {
        res.status(404).json({ message: 'API route not found.' });
    });

    app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
        if (err instanceof SyntaxError && 'body' in err) {
            return res.status(400).json({ message: 'Invalid JSON request body.' });
        }
        if (err.message.startsWith('CORS Policy Error:')) {
            return res.status(403).json({ message: err.message });
        }
        if (res.headersSent) {
            return next(err);
        }
        console.error('Unhandled server error:', err);
        return res.status(500).json({ message: 'Internal server error.' });
    });

    return app;
};
