import { buildQueryString } from '../services/apiClient.js';
import { extractUploadedMemoryFile, setFlash } from '../middlewares/webAuthMiddleware.js';

function sanitizeAdminRedirect(rawUrl, fallback = '/admin/dashboard') {
  const value = String(rawUrl || '').trim();
  if (value.startsWith('/admin/') && !value.startsWith('//')) {
    return value;
  }
  return fallback;
}

function buildPagination(basePath, filters, apiData) {
  const page = Number(apiData?.page || 1);
  const totalPages = Math.max(1, Number(apiData?.totalPages || 1));
  const totalCount = Number(apiData?.totalCount || 0);

  return {
    page,
    totalPages,
    totalCount,
    prevUrl: page > 1 ? `${basePath}${buildQueryString({ ...filters, page: page - 1 })}` : '',
    nextUrl:
      page < totalPages ? `${basePath}${buildQueryString({ ...filters, page: page + 1 })}` : '',
  };
}

export function createWebAdminController(apiClient) {
  async function renderUsersList(req, res, config) {
    const filters = {
      search: typeof req.query.search === 'string' ? req.query.search.trim() : '',
      isActive: typeof req.query.isActive === 'string' ? req.query.isActive.trim() : '',
      sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'createdAt',
      sortDirection:
        String(req.query.sortDirection || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC',
      page: Number(req.query.page) > 0 ? Number(req.query.page) : 1,
      pageSize: 10,
    };

    const apiData = await apiClient.request(`${config.apiPath}${buildQueryString(filters)}`, {
      token: req.apiToken,
    });

    res.render('admin/users_list', {
      title: config.heading,
      heading: config.heading,
      basePath: config.basePath,
      currentUrl: req.originalUrl,
      isClientList: config.kind === 'client',
      isDeliveryList: config.kind === 'delivery',
      isCommerceList: config.kind === 'commerce',
      sortOptions: config.sortOptions,
      filters,
      users: apiData?.items || [],
      pagination: buildPagination(config.basePath, filters, apiData),
    });
  }

  return {
    async showDashboard(req, res) {
      const metrics = await apiClient.request('/admin/dashboard', { token: req.apiToken });
      res.render('admin/dashboard', {
        title: 'Dashboard Administrativo',
        metrics,
      });
    },

    listClients(req, res) {
      return renderUsersList(req, res, {
        kind: 'client',
        heading: 'Listado de Clientes',
        basePath: '/admin/clients',
        apiPath: '/admin/clients',
        sortOptions: [
          { value: 'createdAt', label: 'Fecha registro' },
          { value: 'firstName', label: 'Nombre' },
          { value: 'lastName', label: 'Apellido' },
          { value: 'email', label: 'Correo' },
        ],
      });
    },

    listDeliveries(req, res) {
      return renderUsersList(req, res, {
        kind: 'delivery',
        heading: 'Listado de Delivery',
        basePath: '/admin/deliveries',
        apiPath: '/admin/deliveries',
        sortOptions: [
          { value: 'createdAt', label: 'Fecha registro' },
          { value: 'firstName', label: 'Nombre' },
          { value: 'lastName', label: 'Apellido' },
          { value: 'email', label: 'Correo' },
        ],
      });
    },

    listCommerces(req, res) {
      return renderUsersList(req, res, {
        kind: 'commerce',
        heading: 'Listado de Comercios',
        basePath: '/admin/commerces',
        apiPath: '/admin/commerces',
        sortOptions: [
          { value: 'createdAt', label: 'Fecha registro' },
          { value: 'name', label: 'Nombre comercio' },
          { value: 'email', label: 'Correo' },
        ],
      });
    },

    async toggleUserStatus(req, res) {
      const id = String(req.params.id || '').trim();
      const redirectTo = sanitizeAdminRedirect(req.body.redirectTo);
      const isActive = req.body.isActive === 'true';

      try {
        const result = await apiClient.request(`/admin/users/${id}/status`, {
          method: 'PATCH',
          token: req.apiToken,
          body: { isActive },
        });
        setFlash(req, res, 'success', result.message || 'Estado actualizado.');
      } catch (err) {
        setFlash(req, res, 'danger', err.message);
      }

      res.redirect(redirectTo);
    },

    async showConfigurations(req, res) {
      const configurations = await apiClient.request('/admin/configurations', {
        token: req.apiToken,
      });
      res.render('admin/config', {
        title: 'Mantenimiento de configuración',
        configurations: Array.isArray(configurations) ? configurations : [],
      });
    },

    async showEditConfiguration(req, res) {
      const key = String(req.params.key || '').trim();
      const config = await apiClient.request(`/admin/configurations/${key}`, {
        token: req.apiToken,
      });
      res.render('admin/config_edit', {
        title: `Editar ${config.key}`,
        config,
        form: { value: config.value },
      });
    },

    async updateConfiguration(req, res) {
      const key = String(req.params.key || '').trim();
      const config = await apiClient.request(`/admin/configurations/${key}`, {
        token: req.apiToken,
      });
      const rawValue = String(req.body.value ?? '').trim();

      if (!rawValue) {
        return res.status(400).render('admin/config_edit', {
          title: `Editar ${config.key}`,
          config,
          errorMessage: 'El valor de la configuración es requerido.',
          form: { value: rawValue },
        });
      }

      try {
        await apiClient.request(`/admin/configurations/${key}`, {
          method: 'PUT',
          token: req.apiToken,
          body: { value: rawValue },
        });
        setFlash(req, res, 'success', 'Configuración actualizada correctamente.');
        res.redirect('/admin/configurations');
      } catch (err) {
        res.status(err.status || 400).render('admin/config_edit', {
          title: `Editar ${config.key}`,
          config,
          errorMessage: err.message,
          form: { value: rawValue },
        });
      }
    },

    async showAdmins(req, res) {
      const filters = {
        search: typeof req.query.search === 'string' ? req.query.search.trim() : '',
        isActive: typeof req.query.isActive === 'string' ? req.query.isActive.trim() : '',
        sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'createdAt',
        sortDirection:
          String(req.query.sortDirection || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC',
        page: Number(req.query.page) > 0 ? Number(req.query.page) : 1,
        pageSize: 10,
      };

      const apiData = await apiClient.request(`/admin/admins${buildQueryString(filters)}`, {
        token: req.apiToken,
      });

      const admins = (apiData?.items || []).map((item) => ({
        ...item,
        isSelf: item.id === req.webUser.id,
        canModify: !item.isDefaultAdmin && item.id !== req.webUser.id,
      }));

      res.render('admin/admins', {
        title: 'Mantenimiento de administradores',
        filters,
        admins,
        pagination: buildPagination('/admin/admins', filters, apiData),
      });
    },

    showCreateAdmin(_req, res) {
      res.render('admin/admin_form', {
        title: 'Crear administrador',
        isEdit: false,
        actionUrl: '/admin/admins/create',
        form: {},
      });
    },

    async createAdmin(req, res) {
      const form = {
        firstName: String(req.body.firstName || '').trim(),
        lastName: String(req.body.lastName || '').trim(),
        nationalId: String(req.body.nationalId || '').trim(),
        email: String(req.body.email || '').trim(),
        userName: String(req.body.userName || '').trim(),
      };
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (
        !form.firstName ||
        !form.lastName ||
        !form.nationalId ||
        !form.email ||
        !form.userName ||
        !password ||
        !confirmPassword
      ) {
        return res.status(400).render('admin/admin_form', {
          title: 'Crear administrador',
          isEdit: false,
          actionUrl: '/admin/admins/create',
          errorMessage: 'Todos los campos del formulario de administrador son requeridos.',
          form,
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('admin/admin_form', {
          title: 'Crear administrador',
          isEdit: false,
          actionUrl: '/admin/admins/create',
          errorMessage: 'Las contraseñas no coinciden.',
          form,
        });
      }

      try {
        await apiClient.request('/admin/admins', {
          method: 'POST',
          token: req.apiToken,
          body: { ...form, password, confirmPassword },
        });
        setFlash(req, res, 'success', 'Administrador creado correctamente.');
        res.redirect('/admin/admins');
      } catch (err) {
        res.status(err.status || 400).render('admin/admin_form', {
          title: 'Crear administrador',
          isEdit: false,
          actionUrl: '/admin/admins/create',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showEditAdmin(req, res) {
      const id = String(req.params.id || '').trim();
      const target = await apiClient.request(`/admin/admins/${id}`, {
        token: req.apiToken,
      });

      if (target.isDefaultAdmin || target.id === req.webUser.id) {
        setFlash(req, res, 'danger', 'No está permitido editar esta cuenta de administrador.');
        res.redirect('/admin/admins');
        return;
      }

      res.render('admin/admin_form', {
        title: 'Editar administrador',
        isEdit: true,
        actionUrl: `/admin/admins/${id}/edit`,
        form: target,
      });
    },

    async updateAdmin(req, res) {
      const id = String(req.params.id || '').trim();
      const form = {
        firstName: String(req.body.firstName || '').trim(),
        lastName: String(req.body.lastName || '').trim(),
        nationalId: String(req.body.nationalId || '').trim(),
        email: String(req.body.email || '').trim(),
        userName: String(req.body.userName || '').trim(),
      };
      const password = String(req.body.password || '');
      const confirmPassword = String(req.body.confirmPassword || '');

      if (
        !form.firstName ||
        !form.lastName ||
        !form.nationalId ||
        !form.email ||
        !form.userName ||
        !password ||
        !confirmPassword
      ) {
        return res.status(400).render('admin/admin_form', {
          title: 'Editar administrador',
          isEdit: true,
          actionUrl: `/admin/admins/${id}/edit`,
          errorMessage: 'Todos los campos del formulario de administrador son requeridos.',
          form,
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).render('admin/admin_form', {
          title: 'Editar administrador',
          isEdit: true,
          actionUrl: `/admin/admins/${id}/edit`,
          errorMessage: 'Las contraseñas no coinciden.',
          form,
        });
      }

      try {
        await apiClient.request(`/admin/admins/${id}`, {
          method: 'PUT',
          token: req.apiToken,
          body: { ...form, password, confirmPassword },
        });
        setFlash(req, res, 'success', 'Administrador actualizado correctamente.');
        res.redirect('/admin/admins');
      } catch (err) {
        res.status(err.status || 400).render('admin/admin_form', {
          title: 'Editar administrador',
          isEdit: true,
          actionUrl: `/admin/admins/${id}/edit`,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showToggleAdmin(req, res) {
      const id = String(req.params.id || '').trim();
      const targetAdmin = await apiClient.request(`/admin/admins/${id}`, {
        token: req.apiToken,
      });

      if (targetAdmin.isDefaultAdmin || targetAdmin.id === req.webUser.id) {
        setFlash(req, res, 'danger', 'No puedes cambiar el estado de este administrador.');
        res.redirect('/admin/admins');
        return;
      }

      res.render('admin/admin_toggle', {
        title: 'Confirmar cambio de estado',
        targetAdmin,
      });
    },

    async toggleAdmin(req, res) {
      const id = String(req.params.id || '').trim();
      const isActive = req.body.isActive === 'true';

      try {
        const result = await apiClient.request(`/admin/users/${id}/status`, {
          method: 'PATCH',
          token: req.apiToken,
          body: { isActive },
        });
        setFlash(req, res, 'success', result.message || 'Estado actualizado.');
      } catch (err) {
        setFlash(req, res, 'danger', err.message);
      }
      res.redirect('/admin/admins');
    },

    async showCommerceTypes(req, res) {
      const filters = {
        search: typeof req.query.search === 'string' ? req.query.search.trim() : '',
        hasCommerces:
          typeof req.query.hasCommerces === 'string' ? req.query.hasCommerces.trim() : '',
        sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'name',
        sortDirection:
          String(req.query.sortDirection || 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC',
        page: Number(req.query.page) > 0 ? Number(req.query.page) : 1,
        pageSize: 10,
      };

      const apiData = await apiClient.request(`/admin/commerce-types${buildQueryString(filters)}`, {
        token: req.apiToken,
      });

      res.render('admin/commerce_types', {
        title: 'Mantenimiento de tipos de comercios',
        filters,
        commerceTypes: apiData?.items || [],
        pagination: buildPagination('/admin/commerce-types', filters, apiData),
      });
    },

    showCreateCommerceType(_req, res) {
      res.render('admin/commerce_type_form', {
        title: 'Crear tipo de comercio',
        isEdit: false,
        actionUrl: '/admin/commerce-types/create',
        form: {},
      });
    },

    async createCommerceType(req, res) {
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
      };

      if (req.uploadError) {
        return res.status(400).render('admin/commerce_type_form', {
          title: 'Crear tipo de comercio',
          isEdit: false,
          actionUrl: '/admin/commerce-types/create',
          errorMessage: req.uploadError,
          form,
        });
      }

      if (!form.name || !form.description) {
        return res.status(400).render('admin/commerce_type_form', {
          title: 'Crear tipo de comercio',
          isEdit: false,
          actionUrl: '/admin/commerce-types/create',
          errorMessage: 'Nombre y descripción del tipo de comercio son requeridos.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        await apiClient.request('/admin/commerce-types', {
          method: 'POST',
          token: req.apiToken,
          body: form,
          file,
        });
        setFlash(req, res, 'success', 'Tipo de comercio creado correctamente.');
        res.redirect('/admin/commerce-types');
      } catch (err) {
        res.status(err.status || 400).render('admin/commerce_type_form', {
          title: 'Crear tipo de comercio',
          isEdit: false,
          actionUrl: '/admin/commerce-types/create',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showEditCommerceType(req, res) {
      const id = String(req.params.id || '').trim();
      const commerceType = await apiClient.request(`/admin/commerce-types/${id}`, {
        token: req.apiToken,
      });
      res.render('admin/commerce_type_form', {
        title: 'Editar tipo de comercio',
        isEdit: true,
        actionUrl: `/admin/commerce-types/${id}/edit`,
        form: commerceType,
      });
    },

    async updateCommerceType(req, res) {
      const id = String(req.params.id || '').trim();
      const existing = await apiClient.request(`/admin/commerce-types/${id}`, {
        token: req.apiToken,
      });
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
        icon: existing.icon || '',
      };

      if (req.uploadError) {
        return res.status(400).render('admin/commerce_type_form', {
          title: 'Editar tipo de comercio',
          isEdit: true,
          actionUrl: `/admin/commerce-types/${id}/edit`,
          errorMessage: req.uploadError,
          form,
        });
      }

      if (!form.name || !form.description) {
        return res.status(400).render('admin/commerce_type_form', {
          title: 'Editar tipo de comercio',
          isEdit: true,
          actionUrl: `/admin/commerce-types/${id}/edit`,
          errorMessage: 'Nombre y descripción del tipo de comercio son requeridos.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        await apiClient.request(`/admin/commerce-types/${id}`, {
          method: 'PUT',
          token: req.apiToken,
          body: { name: form.name, description: form.description },
          file,
        });
        setFlash(req, res, 'success', 'Tipo de comercio actualizado correctamente.');
        res.redirect('/admin/commerce-types');
      } catch (err) {
        res.status(err.status || 400).render('admin/commerce_type_form', {
          title: 'Editar tipo de comercio',
          isEdit: true,
          actionUrl: `/admin/commerce-types/${id}/edit`,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showDeleteCommerceType(req, res) {
      const id = String(req.params.id || '').trim();
      const commerceType = await apiClient.request(`/admin/commerce-types/${id}`, {
        token: req.apiToken,
      });
      res.render('admin/commerce_type_delete', {
        title: 'Eliminar tipo de comercio',
        commerceType,
      });
    },

    async deleteCommerceType(req, res) {
      const id = String(req.params.id || '').trim();
      const result = await apiClient.request(`/admin/commerce-types/${id}`, {
        method: 'DELETE',
        token: req.apiToken,
      });
      setFlash(req, res, 'success', result.message || 'Tipo de comercio eliminado.');
      res.redirect('/admin/commerce-types');
    },
  };
}
