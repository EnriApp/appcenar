import multer from 'multer';

const TOKEN_COOKIE = 'appcenar_token';
const FLASH_COOKIE = 'appcenar_flash';
const CART_COOKIE = 'appcenar_cart';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const webUploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(new Error('Solo se permiten archivos de imagen (jpeg, png, webp, gif).'));
      return;
    }
    cb(null, true);
  },
});

export function extractUploadedMemoryFile(req) {
  if (req.file) return req.file;
  if (Array.isArray(req.files) && req.files.length > 0) return req.files[0];
  return undefined;
}

function baseCookieOptions(req) {
  const isHttps = Boolean(
    req &&
      (req.secure ||
        String(req.get?.('x-forwarded-proto') || '')
          .split(',')[0]
          .trim()
          .toLowerCase() === 'https')
  );

  if (isHttps) {
    return {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    };
  }

  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  };
}

export function setAuthCookie(req, res, token) {
  res.cookie(TOKEN_COOKIE, token, {
    ...baseCookieOptions(req),
    maxAge: 8 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(req, res) {
  res.clearCookie(TOKEN_COOKIE, baseCookieOptions(req));
}

export function setFlash(req, res, type, message) {
  res.cookie(FLASH_COOKIE, JSON.stringify({ type, message }), {
    ...baseCookieOptions(req),
    maxAge: 5 * 60 * 1000,
  });
}

export function consumeFlash(req, res) {
  const raw = req.cookies?.[FLASH_COOKIE];
  if (!raw) return null;
  res.clearCookie(FLASH_COOKIE, baseCookieOptions(req));
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.message === 'string') {
      return { type: parsed.type === 'danger' ? 'danger' : 'success', message: parsed.message };
    }
    return null;
  } catch {
    return null;
  }
}

export function getCartCookie(req) {
  const raw = req.cookies?.[CART_COOKIE];
  if (!raw) return { commerceId: '', items: [] };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.commerceId !== 'string' || !Array.isArray(parsed.items)) {
      return { commerceId: '', items: [] };
    }
    return parsed;
  } catch {
    return { commerceId: '', items: [] };
  }
}

export function setCartCookie(req, res, cart) {
  res.cookie(CART_COOKIE, JSON.stringify(cart), {
    ...baseCookieOptions(req),
    maxAge: 24 * 60 * 60 * 1000,
  });
}

export function clearCartCookie(req, res) {
  res.clearCookie(CART_COOKIE, baseCookieOptions(req));
}

export function getRoleHomePath(role) {
  switch (role) {
    case 'Client':
      return '/client/home';
    case 'Commerce':
      return '/commerce/orders';
    case 'Delivery':
      return '/delivery/orders';
    case 'Admin':
      return '/admin/dashboard';
    default:
      return '/login';
  }
}

export function verifySameOriginPost(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  const origin = req.get('origin');
  const referer = req.get('referer');

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (expectedHost && originHost !== expectedHost) {
        res.status(403).render('error', {
          title: 'Solicitud bloqueada',
          statusCode: 403,
          message: 'Origen no autorizado para enviar formularios.',
        });
        return;
      }
    } catch {
      res.status(403).render('error', {
        title: 'Solicitud bloqueada',
        statusCode: 403,
        message: 'Cabecera de origen inválida.',
      });
      return;
    }
  } else if (referer) {
    try {
      const refererHost = new URL(referer).host;
      if (expectedHost && refererHost !== expectedHost) {
        res.status(403).render('error', {
          title: 'Solicitud bloqueada',
          statusCode: 403,
          message: 'Referencia no autorizada.',
        });
        return;
      }
    } catch {
      res.status(403).render('error', {
        title: 'Solicitud bloqueada',
        statusCode: 403,
        message: 'Cabecera Referer inválida.',
      });
      return;
    }
  }
  next();
}

export function createWebAuthMiddleware(apiClient) {
  async function attachSessionUser(req, res, next) {
    res.locals.currentPath = req.path;
    res.locals.flash = consumeFlash(req, res);

    const token = req.cookies?.[TOKEN_COOKIE];
    if (!token) {
      req.webUser = null;
      req.apiToken = null;
      res.locals.currentUser = null;
      next();
      return;
    }

    try {
      const profile = await apiClient.request('/account/profile', { token });
      req.webUser = profile;
      req.apiToken = token;
      res.locals.currentUser = profile;
      res.locals.isClient = profile.role === 'Client';
      res.locals.isCommerce = profile.role === 'Commerce';
      res.locals.isDelivery = profile.role === 'Delivery';
      res.locals.isAdmin = profile.role === 'Admin';
      res.locals.roleHomePath = getRoleHomePath(profile.role);
    } catch {
      clearAuthCookie(req, res);
      req.webUser = null;
      req.apiToken = null;
      res.locals.currentUser = null;
    }
    next();
  }

  function redirectIfAuthenticated(req, res, next) {
    if (req.webUser) {
      res.redirect(getRoleHomePath(req.webUser.role));
      return;
    }
    next();
  }

  function requireWebRole(...allowedRoles) {
    return (req, res, next) => {
      if (!req.webUser || !req.apiToken) {
        setFlash(req, res, 'danger', 'Debes iniciar sesión para acceder a esta sección.');
        res.redirect('/login');
        return;
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(req.webUser.role)) {
        res.status(403).render('error', {
          title: 'Acceso denegado',
          statusCode: 403,
          message: 'No tienes permisos para acceder a esta pantalla.',
          backHref: getRoleHomePath(req.webUser.role),
        });
        return;
      }

      next();
    };
  }

  return {
    attachSessionUser,
    redirectIfAuthenticated,
    requireWebRole,
  };
}
