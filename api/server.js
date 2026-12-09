import { createApiApp } from './app.js';
import { env } from './config/env.js';

const apiApp = await createApiApp();

apiApp.listen(env.apiPort, '0.0.0.0', () => {
  console.log(
    `AppCenar REST API (${env.nodeEnv} / ${env.mongoDbName}) running on http://localhost:${env.apiPort}`
  );
});
