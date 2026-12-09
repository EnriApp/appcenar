import { extractUploadedMemoryFile, setFlash } from '../middlewares/webAuthMiddleware.js';

export function createWebDeliveryController(apiClient) {
  return {
    async showOrders(req, res) {
      const data = await apiClient.request('/delivery/orders?pageSize=50', {
        token: req.apiToken,
      });
      res.render('delivery/orders', {
        title: 'Pedidos asignados',
        orders: data?.items || [],
      });
    },

    async showOrderDetail(req, res) {
      const orderId = String(req.params.id || '').trim();
      const order = await apiClient.request(`/delivery/orders/${orderId}`, {
        token: req.apiToken,
      });
      res.render('delivery/order_detail', {
        title: 'Detalle del pedido',
        order,
      });
    },

    async completeOrder(req, res) {
      const orderId = String(req.params.id || '').trim();
      try {
        const result = await apiClient.request(`/delivery/orders/${orderId}/complete`, {
          method: 'POST',
          token: req.apiToken,
        });
        setFlash(req, res, 'success', result.message || 'Pedido completado.');
      } catch (err) {
        setFlash(req, res, 'danger', err.message);
      }
      res.redirect(`/delivery/orders/${orderId}`);
    },

    showProfile(req, res) {
      res.render('delivery/profile', {
        title: 'Perfil del delivery',
        form: {
          firstName: req.webUser.firstName,
          lastName: req.webUser.lastName,
          phone: req.webUser.phone,
          profilePhoto: req.webUser.profilePhoto,
        },
      });
    },

    async updateProfile(req, res) {
      const form = {
        firstName: String(req.body.firstName || '').trim(),
        lastName: String(req.body.lastName || '').trim(),
        phone: String(req.body.phone || '').trim(),
        profilePhoto: req.webUser.profilePhoto,
      };

      if (req.uploadError) {
        return res.status(400).render('delivery/profile', {
          title: 'Perfil del delivery',
          errorMessage: req.uploadError,
          form,
        });
      }

      if (!form.firstName || !form.lastName || !form.phone) {
        return res.status(400).render('delivery/profile', {
          title: 'Perfil del delivery',
          errorMessage: 'Nombre, apellido y teléfono son requeridos.',
          form,
        });
      }

      try {
        const file = extractUploadedMemoryFile(req);
        await apiClient.request('/account/profile', {
          method: 'PUT',
          token: req.apiToken,
          body: {
            firstName: form.firstName,
            lastName: form.lastName,
            phone: form.phone,
          },
          file,
        });
        setFlash(req, res, 'success', 'Perfil actualizado correctamente.');
        res.redirect('/delivery/orders');
      } catch (err) {
        res.status(err.status || 400).render('delivery/profile', {
          title: 'Perfil del delivery',
          errorMessage: err.message,
          form,
        });
      }
    },
  };
}
