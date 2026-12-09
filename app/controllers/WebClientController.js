import { buildQueryString } from '../services/apiClient.js';
import {
  clearCartCookie,
  extractUploadedMemoryFile,
  getCartCookie,
  setCartCookie,
  setFlash,
} from '../middlewares/webAuthMiddleware.js';

function sanitizeClientRedirect(rawUrl, fallback = '/client/commerces') {
  const value = String(rawUrl || '').trim();
  if (value.startsWith('/client/') && !value.startsWith('//')) {
    return value;
  }
  return fallback;
}

export function createWebClientController(apiClient) {
  async function buildCheckoutContext(req, selectedAddressId = '') {
    const cart = getCartCookie(req);
    if (!cart.commerceId || !cart.items.length) {
      return null;
    }

    const [catalog, addressesData, itbisData] = await Promise.all([
      apiClient.request(`/client/commerces/${cart.commerceId}/catalog`, { token: req.apiToken }),
      apiClient.request('/client/addresses?pageSize=100', { token: req.apiToken }),
      apiClient.request('/client/itbis', { token: req.apiToken }),
    ]);

    const productLookup = new Map();
    for (const cat of catalog.categories || []) {
      for (const p of cat.products || []) {
        productLookup.set(p.id, p);
      }
    }

    let subtotal = 0;
    const validItems = [];
    for (const entry of cart.items) {
      const prod = productLookup.get(entry.productId);
      if (prod) {
        const qty = Number(entry.quantity || 1);
        subtotal = Number((subtotal + prod.price * qty).toFixed(2));
        validItems.push({ productId: prod.id, quantity: qty });
      }
    }

    if (validItems.length === 0) {
      return null;
    }

    const itbisRate = Number(itbisData?.value ?? 18);
    const itbisAmount = Number(((subtotal * itbisRate) / 100).toFixed(2));
    const total = Number((subtotal + itbisAmount).toFixed(2));

    return {
      commerce: catalog.commerce,
      addresses: addressesData?.items || [],
      validItems,
      subtotal,
      itbisRate,
      itbisAmount,
      total,
      selectedAddressId,
    };
  }

  return {
    async showHome(req, res) {
      const data = await apiClient.request('/client/commerce-types?pageSize=100', {
        token: req.apiToken,
      });
      res.render('client/home', {
        title: 'Home del Cliente',
        commerceTypes: data?.items || [],
      });
    },

    async showCommerces(req, res) {
      const typeId = typeof req.query.typeId === 'string' ? req.query.typeId.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

      const [typesData, commercesData] = await Promise.all([
        apiClient.request('/client/commerce-types?pageSize=100', { token: req.apiToken }),
        apiClient.request(
          `/client/commerces${buildQueryString({ commerceTypeId: typeId, search, pageSize: 100 })}`,
          { token: req.apiToken }
        ),
      ]);

      const selectedType = (typesData?.items || []).find((t) => t.id === typeId);

      res.render('client/commerces', {
        title: selectedType ? selectedType.name : 'Comercios',
        typeId,
        typeName: selectedType?.name || '',
        search,
        totalCount: commercesData?.totalCount || 0,
        commerces: commercesData?.items || [],
        currentUrl: req.originalUrl,
      });
    },

    async toggleFavorite(req, res) {
      const commerceId = String(req.params.commerceId || '').trim();
      const redirectTo = sanitizeClientRedirect(req.body.redirectTo);

      try {
        const favs = await apiClient.request('/client/favorites?pageSize=100', {
          token: req.apiToken,
        });
        const isFav = (favs?.items || []).some((f) => f.commerceId === commerceId);

        if (isFav) {
          await apiClient.request(`/client/favorites/${commerceId}`, {
            method: 'DELETE',
            token: req.apiToken,
          });
          setFlash(req, res, 'success', 'Comercio removido de tus favoritos.');
        } else {
          await apiClient.request(`/client/favorites/${commerceId}`, {
            method: 'POST',
            token: req.apiToken,
          });
          setFlash(req, res, 'success', 'Comercio agregado a tus favoritos.');
        }
      } catch (err) {
        setFlash(req, res, 'danger', err.message);
      }

      res.redirect(redirectTo);
    },

    async showCatalog(req, res) {
      const commerceId = String(req.params.commerceId || '').trim();
      const catalog = await apiClient.request(`/client/commerces/${commerceId}/catalog`, {
        token: req.apiToken,
      });

      const cart = getCartCookie(req);
      const cartProductIds = new Set(
        cart.commerceId === commerceId ? cart.items.map((i) => i.productId) : []
      );

      const productLookup = new Map();
      const categories = (catalog.categories || []).map((cat) => ({
        ...cat,
        products: (cat.products || []).map((p) => {
          productLookup.set(p.id, p);
          return { ...p, inCart: cartProductIds.has(p.id) };
        }),
      }));

      const cartItems = [];
      let subtotal = 0;
      if (cart.commerceId === commerceId) {
        for (const entry of cart.items) {
          const prod = productLookup.get(entry.productId);
          if (prod) {
            cartItems.push({
              productId: prod.id,
              productName: prod.name,
              unitPrice: prod.price,
              quantity: entry.quantity || 1,
            });
            subtotal = Number((subtotal + prod.price * (entry.quantity || 1)).toFixed(2));
          }
        }
      }

      res.render('client/catalog', {
        title: catalog.commerce.name,
        commerce: catalog.commerce,
        categories,
        cartItems,
        subtotal,
      });
    },

    async addToCart(req, res) {
      const commerceId = String(req.params.commerceId || '').trim();
      const productId = String(req.body.productId || '').trim();

      if (!productId) {
        res.redirect(`/client/commerces/${commerceId}`);
        return;
      }

      const catalog = await apiClient.request(`/client/commerces/${commerceId}/catalog`, {
        token: req.apiToken,
      });
      const validIds = new Set();
      for (const cat of catalog.categories || []) {
        for (const p of cat.products || []) {
          validIds.add(p.id);
        }
      }

      if (!validIds.has(productId)) {
        setFlash(req, res, 'danger', 'El producto seleccionado no está disponible en este comercio.');
        res.redirect(`/client/commerces/${commerceId}`);
        return;
      }

      const existing = getCartCookie(req);
      const cart =
        existing.commerceId === commerceId
          ? { commerceId, items: [...existing.items] }
          : { commerceId, items: [] };

      if (!cart.items.some((item) => item.productId === productId)) {
        cart.items.push({ productId, quantity: 1 });
      }

      setCartCookie(req, res, cart);
      res.redirect(`/client/commerces/${commerceId}`);
    },

    removeFromCart(req, res) {
      const commerceId = String(req.params.commerceId || '').trim();
      const productId = String(req.body.productId || '').trim();
      const existing = getCartCookie(req);

      if (existing.commerceId === commerceId) {
        const nextItems = existing.items.filter((item) => item.productId !== productId);
        if (nextItems.length === 0) {
          clearCartCookie(req, res);
        } else {
          setCartCookie(req, res, { commerceId, items: nextItems });
        }
      }

      res.redirect(`/client/commerces/${commerceId}`);
    },

    async showCheckout(req, res) {
      const ctx = await buildCheckoutContext(req);
      if (!ctx) {
        clearCartCookie(req, res);
        setFlash(req, res, 'danger', 'Tu carrito está vacío. Agrega productos antes de continuar.');
        res.redirect('/client/home');
        return;
      }

      res.render('client/checkout', {
        title: 'Confirmar pedido',
        ...ctx,
      });
    },

    async createOrder(req, res) {
      const addressId = String(req.body.addressId || '').trim();
      const ctx = await buildCheckoutContext(req, addressId);
      if (!ctx) {
        clearCartCookie(req, res);
        setFlash(req, res, 'danger', 'Tu carrito está vacío.');
        res.redirect('/client/home');
        return;
      }

      if (!addressId) {
        return res.status(400).render('client/checkout', {
          title: 'Confirmar pedido',
          ...ctx,
          errorMessage: 'Debes seleccionar una dirección de entrega.',
        });
      }

      try {
        await apiClient.request('/client/orders', {
          method: 'POST',
          token: req.apiToken,
          body: { addressId, items: ctx.validItems },
        });
        clearCartCookie(req, res);
        setFlash(req, res, 'success', 'Pedido creado en estado Pendiente.');
        res.redirect('/client/orders');
      } catch (err) {
        res.status(err.status || 400).render('client/checkout', {
          title: 'Confirmar pedido',
          ...ctx,
          errorMessage: err.message,
        });
      }
    },

    showProfile(req, res) {
      res.render('client/profile', {
        title: 'Mi perfil',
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
        return res.status(400).render('client/profile', {
          title: 'Mi perfil',
          errorMessage: req.uploadError,
          form,
        });
      }

      if (!form.firstName || !form.lastName || !form.phone) {
        return res.status(400).render('client/profile', {
          title: 'Mi perfil',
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
        res.redirect('/client/home');
      } catch (err) {
        res.status(err.status || 400).render('client/profile', {
          title: 'Mi perfil',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showOrders(req, res) {
      const data = await apiClient.request('/client/orders?pageSize=50', {
        token: req.apiToken,
      });
      res.render('client/orders', {
        title: 'Mis pedidos',
        orders: data?.items || [],
      });
    },

    async showOrderDetail(req, res) {
      const orderId = String(req.params.id || '').trim();
      const order = await apiClient.request(`/client/orders/${orderId}`, {
        token: req.apiToken,
      });
      res.render('client/order_detail', {
        title: `Pedido - ${order.commerceName}`,
        order,
      });
    },

    async showAddresses(req, res) {
      const data = await apiClient.request('/client/addresses?pageSize=100', {
        token: req.apiToken,
      });
      res.render('client/addresses', {
        title: 'Mis direcciones',
        addresses: data?.items || [],
      });
    },

    showCreateAddress(_req, res) {
      res.render('client/address_form', {
        title: 'Crear dirección',
        isEdit: false,
        actionUrl: '/client/addresses/create',
        form: {},
      });
    },

    async createAddress(req, res) {
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
      };

      if (!form.name || !form.description) {
        return res.status(400).render('client/address_form', {
          title: 'Crear dirección',
          isEdit: false,
          actionUrl: '/client/addresses/create',
          errorMessage: 'El nombre y la descripción de la dirección son requeridos.',
          form,
        });
      }

      try {
        await apiClient.request('/client/addresses', {
          method: 'POST',
          token: req.apiToken,
          body: form,
        });
        setFlash(req, res, 'success', 'Dirección creada correctamente.');
        res.redirect('/client/addresses');
      } catch (err) {
        res.status(err.status || 400).render('client/address_form', {
          title: 'Crear dirección',
          isEdit: false,
          actionUrl: '/client/addresses/create',
          errorMessage: err.message,
          form,
        });
      }
    },

    async showEditAddress(req, res) {
      const id = String(req.params.id || '').trim();
      const address = await apiClient.request(`/client/addresses/${id}`, {
        token: req.apiToken,
      });
      res.render('client/address_form', {
        title: 'Editar dirección',
        isEdit: true,
        actionUrl: `/client/addresses/${id}/edit`,
        form: address,
      });
    },

    async updateAddress(req, res) {
      const id = String(req.params.id || '').trim();
      const form = {
        name: String(req.body.name || '').trim(),
        description: String(req.body.description || '').trim(),
      };

      if (!form.name || !form.description) {
        return res.status(400).render('client/address_form', {
          title: 'Editar dirección',
          isEdit: true,
          actionUrl: `/client/addresses/${id}/edit`,
          errorMessage: 'El nombre y la descripción de la dirección son requeridos.',
          form,
        });
      }

      try {
        await apiClient.request(`/client/addresses/${id}`, {
          method: 'PUT',
          token: req.apiToken,
          body: form,
        });
        setFlash(req, res, 'success', 'Dirección actualizada correctamente.');
        res.redirect('/client/addresses');
      } catch (err) {
        res.status(err.status || 400).render('client/address_form', {
          title: 'Editar dirección',
          isEdit: true,
          actionUrl: `/client/addresses/${id}/edit`,
          errorMessage: err.message,
          form,
        });
      }
    },

    async showDeleteAddress(req, res) {
      const id = String(req.params.id || '').trim();
      const address = await apiClient.request(`/client/addresses/${id}`, {
        token: req.apiToken,
      });
      res.render('client/address_delete', {
        title: 'Eliminar dirección',
        address,
      });
    },

    async deleteAddress(req, res) {
      const id = String(req.params.id || '').trim();
      await apiClient.request(`/client/addresses/${id}`, {
        method: 'DELETE',
        token: req.apiToken,
      });
      setFlash(req, res, 'success', 'Dirección eliminada correctamente.');
      res.redirect('/client/addresses');
    },

    async showFavorites(req, res) {
      const data = await apiClient.request('/client/favorites?pageSize=100', {
        token: req.apiToken,
      });
      res.render('client/favorites', {
        title: 'Mis favoritos',
        favorites: data?.items || [],
      });
    },

    async removeFavorite(req, res) {
      const commerceId = String(req.params.commerceId || '').trim();
      await apiClient.request(`/client/favorites/${commerceId}`, {
        method: 'DELETE',
        token: req.apiToken,
      });
      setFlash(req, res, 'success', 'Comercio removido de tus favoritos.');
      res.redirect('/client/favorites');
    },
  };
}
