import { env } from '../api/config/env.js';
import { createWebApp } from './app.js';

const appPort = Number(process.env.APP_PORT || env.appPort || 5173);
const apiBaseUrl = process.env.API_BASE_URL || `http://127.0.0.1:${env.apiPort}/api`;

const webApp = createWebApp({ apiBaseUrl });

webApp.listen(appPort, '0.0.0.0', () => {
  console.log(`AppCenar Web App (Handlebars MVC) listening on http://localhost:${appPort} -> API ${apiBaseUrl}`);
});
