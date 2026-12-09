import { extractUploadedMemoryFile, setFlash } from '../middlewares/webAuthMiddleware.js';

export function createWebCommerceController(apiClient) {
  return {
    async showOrders(req, res) {
      const data = await apiClient.request('/commerce/orders?pageSize=50', {
        token: req.apiToken,
      });
      res.render('commerce/orders', {
        title: 'Pedidos recibidos',
        orders: data?.items || [],
      });
    },

    async showOrderDetail(req, res) {
      const orderId = String(req.params.id || '').trim();
      const order = await apiClient.request(`/commerce/orders/${orderId}`, {
        token: req.apiToken,
      });
      res.render('commerce/order_detail', {
        title: 'Detalle del pedido',
        order,
      });
    },

    async assignDelivery(req, res) {
      const orderId = String(req.params.id || '').trim();
      try {
        const result = await apiClient.request(`/commerce/orders/${orderId}/assign-delivery`, {
          method: 'POST',
          token: req.apiToken,
        });
        setFlash(req, res, 'success', result.message || 'Delivery asignado correctamente.');
      } catch (err) {
        setFlash(req, res, 'danger', err.message);
      }
      res.redirect(`/commerce/orders/${orderId}`);
    },

    showProfile(req, res) {
      const commerce = req.webUser.commerce || {};
      res.render('commerce/profile', {
        title: 'Perfil del comercio',
        form: {
          openingTime: commerce.openingTime || '',
          closingTime: commerce.closingTime || '',
          phone: commerce.phone || req.webUser.phone || '',
          email: commerce.email || req.webUser.email || '',
          logo: commerce.logo || '',
        },
      });
    },

    async updateProfile(req, res) {
      const commerce = req.webUser.commerce || {};
      const form = {
        openingTime: String(req.body.openingTime || '').trim(),
        closingTime: String(req.body.closingTime || '').trim(),
        phone: String(req.body.phone || '').trim(),
        email: String(req.body.email || '').trim(),
        logo: commerce.logo || '',
      };

      if (req.uploadError) {
        return res.status(400).render('commerce/profile', {
          title: 'Perfil del comercio',
          errorMessage: req.uploadError,
          form,
        });
      }

      if (!form.openingTime || !form.closingTime || !form.phone || !form.email) {
        return res.status(400).render('commerce/profile', {
          title: 'Perfil del comercio',
          errorMessage: 'Horario, teléfono y correo son requeridos.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        await apiClient.request('/account/profile', {
          method: 'PUT',
          token: req.apiToken,
          body: {
            openingTime: form.openingTime,
            closingTime: form.closingTime,
            phone: form.phone,
            email: form.email,
          },
          file,
        });
        setFlash(req, res, 'success', 'Perfil del comercio actualizado correctamente.');
        res.redirect('/commerce/orders');
      } catch (err) {
        res.status(err.status || 400).render('commerce/profile', {
          title: 'Perfil del comercio',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showCategories(req, res) {
      const data = await apiClient.request('/commerce/categories?pageSize=100', {
        token: req.apiToken,
      });
      res.render('commerce/categories', {
        title: 'Mantenimiento de categorías',
        categories: data?.items || [],
      });
    },

    showCreateCategory(_req, res) {
      res.render('commerce/category_form', {
        title: 'Crear categoría',
        isEdit: false,
        actionUrl: '/commerce/categories/create',
        form: {},
      });
    },

    async createCategory(req, res) {
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
      };

      if (!form.name || !form.description) {
        return res.status(400).render('commerce/category_form', {
          title: 'Crear categoría',
          isEdit: false,
          actionUrl: '/commerce/categories/create',
          errorMessage: 'El nombre y la descripción de la categoría son requeridos.',
          form,
        });
      }

      try {
        await apiClient.request('/commerce/categories', {
          method: 'POST',
          token: req.apiToken,
          body: form,
        });
        setFlash(req, res, 'success', 'Categoría creada correctamente.');
        res.redirect('/commerce/categories');
      } catch (err) {
        res.status(err.status || 400).render('commerce/category_form', {
          title: 'Crear categoría',
          isEdit: false,
          actionUrl: '/commerce/categories/create',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showEditCategory(req, res) {
      const id = String(req.params.id || '').trim();
      const category = await apiClient.request(`/commerce/categories/${id}`, {
        token: req.apiToken,
      });
      res.render('commerce/category_form', {
        title: 'Editar categoría',
        isEdit: true,
        actionUrl: `/commerce/categories/${id}/edit`,
        form: category,
      });
    },

    async updateCategory(req, res) {
      const id = String(req.params.id || '').trim();
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
      };

      if (!form.name || !form.description) {
        return res.status(400).render('commerce/category_form', {
          title: 'Editar categoría',
          isEdit: true,
          actionUrl: `/commerce/categories/${id}/edit`,
          errorMessage: 'El nombre y la descripción de la categoría son requeridos.',
          form,
        });
      }

      try {
        await apiClient.request(`/commerce/categories/${id}`, {
          method: 'PUT',
          token: req.apiToken,
          body: form,
        });
        setFlash(req, res, 'success', 'Categoría actualizada correctamente.');
        res.redirect('/commerce/categories');
      } catch (err) {
        res.status(err.status || 400).render('commerce/category_form', {
          title: 'Editar categoría',
          isEdit: true,
          actionUrl: `/commerce/categories/${id}/edit`,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showDeleteCategory(req, res) {
      const id = String(req.params.id || '').trim();
      const category = await apiClient.request(`/commerce/categories/${id}`, {
        token: req.apiToken,
      });
      res.render('commerce/category_delete', {
        title: 'Eliminar categoría',
        category,
      });
    },

    async deleteCategory(req, res) {
      const id = String(req.params.id || '').trim();
      await apiClient.request(`/commerce/categories/${id}`, {
        method: 'DELETE',
        token: req.apiToken,
      });
      setFlash(req, res, 'success', 'Categoría eliminada correctamente.');
      res.redirect('/commerce/categories');
    },

    async showProducts(req, res) {
      const data = await apiClient.request('/commerce/products?pageSize=100', {
        token: req.apiToken,
      });
      res.render('commerce/products', {
        title: 'Mantenimiento de productos',
        products: data?.items || [],
      });
    },

    async showCreateProduct(req, res) {
      const categoriesData = await apiClient.request('/commerce/categories?pageSize=100', {
        token: req.apiToken,
      });
      res.render('commerce/product_form', {
        title: 'Crear producto',
        isEdit: false,
        actionUrl: '/commerce/products/create',
        categories: categoriesData?.items || [],
        form: {},
      });
    },

    async createProduct(req, res) {
      const categoriesData = await apiClient.request('/commerce/categories?pageSize=100', {
        token: req.apiToken,
      });
      const categories = categoriesData?.items || [];
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
        price: String(req.body.price || '').trim(),
        categoryId: String(req.body.categoryId || '').trim(),
      };

      if (req.uploadError) {
        return res.status(400).render('commerce/product_form', {
          title: 'Crear producto',
          isEdit: false,
          actionUrl: '/commerce/products/create',
          categories,
          errorMessage: req.uploadError,
          form,
        });
      }

      const file = extractUploadedMemoryFile(req);
      const numericPrice = Number(form.price);
      if (
        !form.name ||
        !form.description ||
        !Number.isFinite(numericPrice) ||
        numericPrice <= 0 ||
        !form.categoryId ||
        !file
      ) {
        return res.status(400).render('commerce/product_form', {
          title: 'Crear producto',
          isEdit: false,
          actionUrl: '/commerce/products/create',
          categories,
          errorMessage: 'Todos los campos incluyendo la foto del producto son requeridos.',
          form,
        });
      }

      try {
        await apiClient.request('/commerce/products', {
          method: 'POST',
          token: req.apiToken,
          body: form,
          file,
        });
        setFlash(req, res, 'success', 'Producto creado correctamente.');
        res.redirect('/commerce/products');
      } catch (err) {
        res.status(err.status || 400).render('commerce/product_form', {
          title: 'Crear producto',
          isEdit: false,
          actionUrl: '/commerce/products/create',
          categories,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showEditProduct(req, res) {
      const id = String(req.params.id || '').trim();
      const [product, categoriesData] = await Promise.all([
        apiClient.request(`/commerce/products/${id}`, { token: req.apiToken }),
        apiClient.request('/commerce/categories?pageSize=100', { token: req.apiToken }),
      ]);
      res.render('commerce/product_form', {
        title: 'Editar producto',
        isEdit: true,
        actionUrl: `/commerce/products/${id}/edit`,
        categories: categoriesData?.items || [],
        form: product,
      });
    },

    async updateProduct(req, res) {
      const id = String(req.params.id || '').trim();
      const [existing, categoriesData] = await Promise.all([
        apiClient.request(`/commerce/products/${id}`, { token: req.apiToken }),
        apiClient.request('/commerce/categories?pageSize=100', { token: req.apiToken }),
      ]);
      const categories = categoriesData?.items || [];
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
        price: String(req.body.price || '').trim(),
        categoryId: String(req.body.categoryId || '').trim(),
        photo: existing.photo || '',
      };

      if (req.uploadError) {
        return res.status(400).render('commerce/product_form', {
          title: 'Editar producto',
          isEdit: true,
          actionUrl: `/commerce/products/${id}/edit`,
          categories,
          errorMessage: req.uploadError,
          form,
        });
      }

      const numericPrice = Number(form.price);
      if (
        !form.name ||
        !form.description ||
        !Number.isFinite(numericPrice) ||
        numericPrice <= 0 ||
        !form.categoryId
      ) {
        return res.status(400).render('commerce/product_form', {
          title: 'Editar producto',
          isEdit: true,
          actionUrl: `/commerce/products/${id}/edit`,
          categories,
          errorMessage: 'Nombre, descripción, precio válido y categoría son requeridos.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        await apiClient.request(`/commerce/products/${id}`, {
          method: 'PUT',
          token: req.apiToken,
          body: {
            name: form.name,
            description: form.description,
            price: form.price,
            categoryId: form.categoryId,
          },
          file,
        });
        setFlash(req, res, 'success', 'Producto actualizado correctamente.');
        res.redirect('/commerce/products');
      } catch (err) {
        res.status(err.status || 400).render('commerce/product_form', {
          title: 'Editar producto',
          isEdit: true,
          actionUrl: `/commerce/products/${id}/edit`,
          categories,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showDeleteProduct(req, res) {
      const id = String(req.params.id || '').trim();
      const product = await apiClient.request(`/commerce/products/${id}`, {
        token: req.apiToken,
      });
      res.render('commerce/product_delete', {
        title: 'Eliminar producto',
        product,
      });
    },

    async deleteProduct(req, res) {
      const id = String(req.params.id || '').trim();
      await apiClient.request(`/commerce/products/${id}`, {
        method: 'DELETE',
        token: req.apiToken,
      });
      setFlash(req, res, 'success', 'Producto eliminado correctamente.');
      res.redirect('/commerce/products');
    },
  };
}
