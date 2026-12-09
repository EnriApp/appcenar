import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isQa = nodeEnv === 'qa';

const isProduction = nodeEnv === 'production';

function sanitizeMongoUri(raw) {
  const val = String(raw || '').trim();
  if (!val || /^mongodb(\+srv)?:\/\/[^/]*:$/i.test(val)) {
    return '';
  }
  return val;
}

const rawMongoUri = isQa
  ? process.env.MONGODB_URI_QA || process.env.MONGODB_URI || process.env.MONGO_URL || ''
  : isProduction
    ? process.env.MONGODB_URI_PROD || process.env.MONGODB_URI || process.env.MONGO_URL || ''
    : process.env.MONGODB_URI_DEV || process.env.MONGODB_URI || process.env.MONGO_URL || '';
const mongoUri = sanitizeMongoUri(rawMongoUri);

const rawDataPath = isQa
  ? process.env.MONGO_DATA_QA || './data/mongo_qa'
  : process.env.MONGO_DATA_DEV || './data/mongo_dev';
const mongoDataPath =
  rawDataPath.includes('/') || rawDataPath.includes('\\')
    ? rawDataPath
    : path.join('data', rawDataPath);

const mongoDbName = isQa
  ? process.env.MONGO_DB_QA || 'appcenar_qa'
  : isProduction
    ? process.env.MONGO_DB_PROD || process.env.MONGO_DB_NAME || 'appcenar_prod'
    : process.env.MONGO_DB_DEV || 'appcenar_dev';

// Keep JWT and cookie secrets in server memory when not explicitly provided
const runtimeJwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

const resolvedPort =
  process.env.NGINX_PORT && process.env.PORT === process.env.NGINX_PORT
    ? Number(process.env.DEFAULT_APP_PORT || 3000)
    : Number(process.env.PORT || process.env.DEFAULT_APP_PORT || 3000);

const railwayPublicUrl = process.env.RAILWAY_PUBLIC_DOMAIN
  ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
  : '';

export const env = {
  nodeEnv,
  port: resolvedPort,
  apiPort: Number(process.env.API_PORT || (isProduction ? process.env.PORT : '') || 4000),
  appPort: Number(process.env.APP_PORT || (isProduction ? process.env.PORT : '') || 5173),
  appUrl: process.env.APP_URL || railwayPublicUrl || `http://localhost:${resolvedPort}`,
  apiBaseUrl: process.env.API_BASE_URL || `http://127.0.0.1:${resolvedPort}/api`,
  mongoUri,
  mongoDataPath: path.resolve(process.cwd(), mongoDataPath),
  mongoDbName,
  jwtSecret: runtimeJwtSecret,
  jwtExpiresIn: '8h',
  jwtExpiresInSeconds: 8 * 60 * 60,
  defaultAdminPasscode: process.env.DEFAULT_ADMIN_PASSCODE || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'AppCenar <no-reply@appcenar.local>',
  },
  uploadsDir: path.resolve(process.cwd(), 'api', 'uploads'),
};
