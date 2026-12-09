import cookieParser from 'cookie-parser';
import express from 'express';
import hbs from 'hbs';
import fs from 'node:fs';
import path from 'node:path';
import { createApiClient } from './services/apiClient.js';
import { createWebAuthMiddleware, getRoleHomePath, verifySameOriginPost } from './middlewares/webAuthMiddleware.js';
import { createWebAdminRouter } from './routes/webAdminRoutes.js';
import { createWebAuthRouter } from './routes/webAuthRoutes.js';
import { createWebClientRouter } from './routes/webClientRoutes.js';
import { createWebCommerceRouter } from './routes/webCommerceRoutes.js';
import { createWebDeliveryRouter } from './routes/webDeliveryRoutes.js';
import { registerHbsHelpers } from './utils/hbsHelpers.js';

export function createWebApp(options = {}) {
  const apiBaseUrl =
    options.apiBaseUrl || process.env.API_BASE_URL || `http://127.0.0.1:${process.env.API_PORT || 4000}/api`;
  const apiClient = createApiClient(() => apiBaseUrl);

  const webApp = express();
  webApp.set('trust proxy', 1);

  const viewsDir = path.resolve(process.cwd(), 'app/views');
  const partialsDir = path.join(viewsDir, 'partials');

  const hbsInstance = hbs.create();
  registerHbsHelpers(hbsInstance);

  if (fs.existsSync(partialsDir)) {
    for (const fileName of fs.readdirSync(partialsDir)) {
      if (fileName.endsWith('.hbs')) {
        const partialName = fileName.slice(0, -4);
        const partialContent = fs.readFileSync(path.join(partialsDir, fileName), 'utf8');
        hbsInstance.registerPartial(partialName, partialContent);
      }
    }
  }

  webApp.set('view engine', 'hbs');
  webApp.engine('hbs', hbsInstance.__express);
  webApp.set('views', viewsDir);
  webApp.set('view options', { layout: 'layout' });

  const bootstrapDist = path.resolve(process.cwd(), 'node_modules/bootstrap/dist');
  const publicDir = path.resolve(process.cwd(), 'public');
  const uploadsDir = path.resolve(process.cwd(), 'api/uploads');

  webApp.use('/vendor/bootstrap', express.static(bootstrapDist));
  webApp.use('/uploads', express.static(uploadsDir));
  webApp.use(express.static(publicDir));

  webApp.use(express.urlencoded({ extended: true }));
  webApp.use(cookieParser());
  webApp.use(verifySameOriginPost);

  const webAuth = createWebAuthMiddleware(apiClient);
  webApp.use(webAuth.attachSessionUser);

  webApp.use('/', createWebAuthRouter(apiClient, webAuth));
  webApp.use('/client', createWebClientRouter(apiClient, webAuth));
  webApp.use('/commerce', createWebCommerceRouter(apiClient, webAuth));
  webApp.use('/delivery', createWebDeliveryRouter(apiClient, webAuth));
  webApp.use('/admin', createWebAdminRouter(apiClient, webAuth));

  webApp.use((req, res) => {
    res.status(404).render('error', {
      title: 'Página no encontrada',
      statusCode: 404,
      message: `La ruta solicitada (${req.path}) no existe.`,
      backHref: req.webUser ? getRoleHomePath(req.webUser.role) : '/login',
    });
  });

  webApp.use((err, req, res, _next) => {
    const statusCode = Number(err.status) >= 400 && Number(err.status) < 600 ? Number(err.status) : 500;
    res.status(statusCode).render('error', {
      title: statusCode === 404 ? 'Recurso no encontrado' : 'Error de aplicación',
      statusCode,
      message: err.message || 'Ocurrió un error al procesar tu solicitud.',
      backHref: req.webUser ? getRoleHomePath(req.webUser.role) : '/login',
    });
  });

  return webApp;
}
