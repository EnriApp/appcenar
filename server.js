import express from 'express';
import { buildApiRouter } from './api/app.js';
import { connectDatabase } from './api/config/database.js';
import { env } from './api/config/env.js';
import { seedInitialData } from './api/services/seedService.js';
import { createWebApp } from './app/app.js';

async function startServer() {
  await connectDatabase();
  await seedInitialData();

  const app = express();
  app.set('trust proxy', 1);

  app.use('/uploads', express.static(env.uploadsDir));
  app.use('/api', buildApiRouter());

  const webApp = createWebApp({
    apiBaseUrl: `http://127.0.0.1:${env.port}/api`,
  });
  app.use('/', webApp);

  app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `AppCenar unified server (${env.nodeEnv} / ${env.mongoDbName}) listening on http://localhost:${env.port}`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start AppCenar server:', err);
  process.exit(1);
});
