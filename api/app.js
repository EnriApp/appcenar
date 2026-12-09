import cors from 'cors';
import express from 'express';
import { connectDatabase } from './config/database.js';
import { env } from './config/env.js';
import accountRoutes from './routes/accountRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import commerceRoutes from './routes/commerceRoutes.js';
import deliveryRoutes from './routes/deliveryRoutes.js';
import { seedInitialData } from './services/seedService.js';

export function buildApiRouter() {
  const router = express.Router();

  const allowedOrigins = new Set(
    [
      env.appUrl,
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173',
    ].filter(Boolean)
  );

  router.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  );

  router.use(express.json({ limit: '2mb' }));
  router.use(express.urlencoded({ extended: true }));

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', environment: env.nodeEnv, database: env.mongoDbName });
  });

  router.use('/auth', authRoutes);
  router.use('/account', accountRoutes);
  router.use('/client', clientRoutes);
  router.use('/commerce', commerceRoutes);
  router.use('/delivery', deliveryRoutes);
  router.use('/admin', adminRoutes);

  router.use((err, _req, res, _next) => {
    const status =
      err.message?.includes('Only image files') || err.name === 'MulterError' ? 400 : 500;
    res.status(status).json({
      message: err.message || 'Error interno del servidor.',
    });
  });

  return router;
}

export async function createApiApp(dbOptions = {}) {
  await connectDatabase(dbOptions);
  await seedInitialData();

  const app = express();
  app.use('/uploads', express.static(env.uploadsDir));
  app.use('/api', buildApiRouter());

  return app;
}
