import {
  clearAuthCookie,
  clearCartCookie,
  extractUploadedMemoryFile,
  getRoleHomePath,
  setAuthCookie,
  setFlash,
  webUploadMemory,
} from '../middlewares/webAuthMiddleware.js';

export function singleImageUpload(fieldName) {
  const middleware = webUploadMemory.single(fieldName);
  return (req, res, next) => {
    middleware(req, res, (err) => {
      if (err) {
        req.uploadError = err.message || 'Archivo de imagen inválido.';
      }
      next();
    });
  };
}

export function createWebAuthController(apiClient) {
  async function getNeedsAdminSetup() {
    try {
      const status = await apiClient.request('/auth/bootstrap-status');
      return Boolean(status?.needsAdminSetup);
    } catch {
      return false;
    }
  }

  return {
    rootRedirect(req, res) {
      if (req.webUser) {
        res.redirect(getRoleHomePath(req.webUser.role));
        return;
      }
      res.redirect('/login');
    },

    async showLogin(req, res) {
      const needsAdminSetup = await getNeedsAdminSetup();
      res.render('auth/login', {
        title: 'Iniciar sesión',
        needsAdminSetup,
        form: {},
      });
    },

    async handleBootstrapAdmin(req, res) {
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');
      const applyToDemoAccounts = req.body.applyToDemoAccounts === 'true';

      if (password.length < 6) {
        return res.status(400).render('auth/login', {
          title: 'Iniciar sesión',
          needsAdminSetup: true,
          bootstrapError: 'La contraseña inicial debe tener al menos 6 caracteres.',
          form: {},
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('auth/login', {
          title: 'Iniciar sesión',
          needsAdminSetup: true,
          bootstrapError: 'Las contraseñas iniciales no coinciden.',
          form: {},
        });
      }

      try {
        const result = await apiClient.request('/auth/bootstrap-admin', {
          method: 'POST',
          body: { password, confirmPassword, applyToDemoAccounts },
        });
        setFlash(req, res, 'success', result.message || 'Acceso inicial configurado.');
        res.redirect('/login');
      } catch (err) {
        const needsAdminSetup = await getNeedsAdminSetup();
        res.status(err.status || 400).render('auth/login', {
          title: 'Iniciar sesión',
          needsAdminSetup,
          bootstrapError: err.message,
          form: {},
        });
      }
    },

    async handleLogin(req, res) {
      const identifier = String(req.body.identifier || '').trim();
      const password = String(req.body.password || '');

      if (!identifier || !password) {
        const needsAdminSetup = await getNeedsAdminSetup();
        return res.status(400).render('auth/login', {
          title: 'Iniciar sesión',
          needsAdminSetup,
          errorMessage: 'El correo o nombre de usuario y la contraseña son requeridos.',
          form: { identifier },
        });
      }

      try {
        const data = await apiClient.request('/auth/login', {
          method: 'POST',
          body: { identifier, password },
        });
        setAuthCookie(req, res, data.token);
        res.redirect(getRoleHomePath(data.user.role));
      } catch (err) {
        const needsAdminSetup = await getNeedsAdminSetup();
        res.status(err.status || 401).render('auth/login', {
          title: 'Iniciar sesión',
          needsAdminSetup,
          errorMessage: err.message || 'Credenciales inválidas.',
          form: { identifier },
        });
      }
    },

    handleLogout(req, res) {
      clearAuthCookie(req, res);
      clearCartCookie(req, res);
      res.redirect('/login');
    },

    showRegister(_req, res) {
      res.render('auth/register', {
        title: 'Registro',
        form: { role: 'Client' },
      });
    },

    async handleRegister(req, res) {
      const form = {
        firstName: String(req.body.firstName || '').trim(),
        lastName: String(req.body.lastName || '').trim(),
        phone: String(req.body.phone || '').trim(),
        email: String(req.body.email || '').trim(),
        userName: String(req.body.userName || '').trim(),
        role: String(req.body.role || 'Client').trim(),
      };
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (req.uploadError) {
        return res.status(400).render('auth/register', {
          title: 'Registro',
          errorMessage: req.uploadError,
          form,
        });
      }

      if (
        !form.firstName ||
        !form.lastName ||
        !form.phone ||
        !form.email ||
        !form.userName ||
        !password ||
        !confirmPassword
      ) {
        return res.status(400).render('auth/register', {
          title: 'Registro',
          errorMessage: 'Todos los campos del formulario de registro son requeridos.',
          form,
        });
      }

      if (password.length < 6) {
        return res.status(400).render('auth/register', {
          title: 'Registro',
          errorMessage: 'La contraseña debe tener al menos 6 caracteres.',
          form,
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('auth/register', {
          title: 'Registro',
          errorMessage: 'Las contraseñas no coinciden.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        const result = await apiClient.request('/auth/register', {
          method: 'POST',
          body: { ...form, password, confirmPassword },
          file,
        });
        setFlash(req, res, 'success', result.message);
        res.redirect('/login');
      } catch (err) {
        res.status(err.status || 400).render('auth/register', {
          title: 'Registro',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showRegisterCommerce(_req, res) {
      let commerceTypes = [];
      try {
        const data = await apiClient.request('/auth/commerce-types?pageSize=100');
        commerceTypes = data?.items || [];
      } catch {
        commerceTypes = [];
      }
      res.render('auth/register_commerce', {
        title: 'Registro de Comercio',
        commerceTypes,
        form: {},
      });
    },

    async handleRegisterCommerce(req, res) {
      const form = {
        commerceName: String(req.body.commerceName || '').trim(),
        phone: String(req.body.phone || '').trim(),
        email: String(req.body.email || '').trim(),
        userName: String(req.body.userName || '').trim(),
        openingTime: String(req.body.openingTime || '').trim(),
        closingTime: String(req.body.closingTime || '').trim(),
        commerceTypeId: String(req.body.commerceTypeId || '').trim(),
      };
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      let commerceTypes = [];
      try {
        const data = await apiClient.request('/auth/commerce-types?pageSize=100');
        commerceTypes = data?.items || [];
      } catch {
        commerceTypes = [];
      }

      if (req.uploadError) {
        return res.status(400).render('auth/register_commerce', {
          title: 'Registro de Comercio',
          commerceTypes,
          errorMessage: req.uploadError,
          form,
        });
      }

      if (
        !form.commerceName ||
        !form.phone ||
        !form.email ||
        !form.userName ||
        !form.openingTime ||
        !form.closingTime ||
        !form.commerceTypeId ||
        !password ||
        !confirmPassword
      ) {
        return res.status(400).render('auth/register_commerce', {
          title: 'Registro de Comercio',
          commerceTypes,
          errorMessage: 'Todos los campos del registro de comercio son requeridos.',
          form,
        });
      }

      if (password.length < 6) {
        return res.status(400).render('auth/register_commerce', {
          title: 'Registro de Comercio',
          commerceTypes,
          errorMessage: 'La contraseña debe tener al menos 6 caracteres.',
          form,
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('auth/register_commerce', {
          title: 'Registro de Comercio',
          commerceTypes,
          errorMessage: 'Las contraseñas no coinciden.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        const result = await apiClient.request('/auth/register/commerce', {
          method: 'POST',
          body: { ...form, password, confirmPassword },
          file,
        });
        setFlash(req, res, 'success', result.message);
        res.redirect('/login');
      } catch (err) {
        res.status(err.status || 400).render('auth/register_commerce', {
          title: 'Registro de Comercio',
          commerceTypes,
          errorMessage: err.message,
          form,
        });
      }
    },

    showForgotPassword(_req, res) {
      res.render('auth/forgot_password', {
        title: 'Restablecer contraseña',
        form: {},
      });
    },

    async handleForgotPassword(req, res) {
      const identifier = String(req.body.identifier || '').trim();
      if (!identifier) {
        return res.status(400).render('auth/forgot_password', {
          title: 'Restablecer contraseña',
          errorMessage: 'Debes ingresar tu correo o nombre de usuario.',
          form: { identifier },
        });
      }

      try {
        const result = await apiClient.request('/auth/forgot-password', {
          method: 'POST',
          body: { identifier },
        });
        setFlash(req, res, 'success', result.message);
        res.redirect('/login');
      } catch (err) {
        res.status(err.status || 400).render('auth/forgot_password', {
          title: 'Restablecer contraseña',
          errorMessage: err.message,
          form: { identifier },
        });
      }
    },

    showResetPassword(req, res) {
      const token = String(req.query.token || '').trim();
      res.render('auth/reset_password', {
        title: 'Nueva contraseña',
        token,
      });
    },

    async handleResetPassword(req, res) {
      const token = String(req.body.token || '').trim();
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (!token || !password || !confirmPassword) {
        return res.status(400).render('auth/reset_password', {
          title: 'Nueva contraseña',
          token,
          errorMessage: 'Todos los campos son requeridos.',
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('auth/reset_password', {
          title: 'Nueva contraseña',
          token,
          errorMessage: 'Las contraseñas no coinciden.',
        });
      }

      try {
        const result = await apiClient.request('/auth/reset-password', {
          method: 'POST',
          body: { token, password, confirmPassword },
        });
        setFlash(req, res, 'success', result.message);
        res.redirect('/login');
      } catch (err) {
        res.status(err.status || 400).render('auth/reset_password', {
          title: 'Nueva contraseña',
          token,
          errorMessage: err.message,
        });
      }
    },

    async showConfirmEmail(req, res) {
      const token = String(req.query.token || '').trim();
      if (!token) {
        return res.status(400).render('auth/confirm_email', {
          title: 'Confirmación de cuenta',
          success: false,
          message: 'El enlace de confirmación no contiene un token válido.',
        });
      }

      try {
        const result = await apiClient.request('/auth/confirm-email', {
          method: 'POST',
          body: { token },
        });
        res.render('auth/confirm_email', {
          title: 'Confirmación de cuenta',
          success: true,
          message: result.message,
        });
      } catch (err) {
        res.status(err.status || 400).render('auth/confirm_email', {
          title: 'Confirmación de cuenta',
          success: false,
          message: err.message,
        });
      }
    },
  };
}
