import { env } from '../config/env.js';
import {
  Address,
  Category,
  Commerce,
  CommerceType,
  Configuration,
  Favorite,
  Order,
  Product,
  Role,
  User,
} from '../models/schemas.js';
import { hashPassword } from '../utils/crypto.js';

export async function seedInitialData() {
  const roleNames = ['Admin', 'Client', 'Delivery', 'Commerce'];
  const rolesMap = new Map();

  for (const name of roleNames) {
    let role = await Role.findOne({ name });
    if (!role) {
      role = await Role.create({ name });
    }
    rolesMap.set(name, role._id);
  }

  await Configuration.findOneAndUpdate(
    { keyUpper: 'ITBIS' },
    {
      $setOnInsert: {
        key: 'ITBIS',
        keyUpper: 'ITBIS',
        value: '18',
        valueType: 'number',
        description: 'Impuesto sobre Transferencias de Bienes Industrializados y Servicios (%)',
      },
    },
    { upsert: true }
  );

  const existingDefaultAdmin = await User.findOne({ isDefaultAdmin: true });
  if (!existingDefaultAdmin) {
    const initialAdminHash = env.defaultAdminPasscode ? hashPassword(env.defaultAdminPasscode) : '';
    await User.create({
      firstName: 'Administrador',
      lastName: 'Principal',
      phone: '809-555-0100',
      email: 'admin@appcenar.local',
      emailLower: 'admin@appcenar.local',
      userName: 'admin',
      userNameLower: 'admin',
      nationalId: '001-0000001-1',
      profilePhoto: '',
      passwordHash: initialAdminHash,
      roleId: rolesMap.get('Admin'),
      roleName: 'Admin',
      isActive: true,
      isDefaultAdmin: true,
      isAvailable: true,
    });
  } else if (env.defaultAdminPasscode) {
    await User.updateOne(
      { _id: existingDefaultAdmin._id },
      { $set: { passwordHash: hashPassword(env.defaultAdminPasscode) } }
    );
  }

  const typeCount = await CommerceType.countDocuments();
  if (typeCount > 0) {
    return;
  }

  const typeRestaurants = await CommerceType.create({
    name: 'Restaurantes',
    description: 'Parrilladas, hamburguesas, comida criolla e internacional.',
    icon: '/assets/images/type_restaurants_1796696716085.jpg',
  });
  const typeMarkets = await CommerceType.create({
    name: 'Mercados',
    description: 'Supermercados, frutas frescas, vegetales y despensa diaria.',
    icon: '/assets/images/type_markets_1796696715441.jpg',
  });
  const typeDrinks = await CommerceType.create({
    name: 'Bebidas',
    description: 'Refrescos artesanales, jugos naturales y bebidas frías.',
    icon: '/assets/images/type_drinks_1796696714963.jpg',
  });
  const typeCafe = await CommerceType.create({
    name: 'Café & Postres',
    description: 'Cafés de especialidad, pastelería y postres artesanales.',
    icon: '/assets/images/type_cafe_1796696715906.jpg',
  });
  await CommerceType.create({
    name: 'Tiendas',
    description: 'Artículos de conveniencia y regalos.',
    icon: '',
  });
  await CommerceType.create({
    name: 'Salud',
    description: 'Farmacias, bienestar y cuidado personal.',
    icon: '',
  });

  const demoPasswordHash = env.defaultAdminPasscode ? hashPassword(env.defaultAdminPasscode) : '';

  const clientUser = await User.create({
    firstName: 'Camila',
    lastName: 'Rodríguez',
    phone: '809-555-0142',
    email: 'client@appcenar.local',
    emailLower: 'client@appcenar.local',
    userName: 'cliente',
    userNameLower: 'cliente',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Client'),
    roleName: 'Client',
    isActive: true,
    isAvailable: true,
  });

  const address1 = await Address.create({
    clientId: clientUser._id,
    name: 'Casa',
    description: 'Calle Cerro Mar #304, Santo Domingo',
  });
  await Address.create({
    clientId: clientUser._id,
    name: 'Oficina',
    description: 'Av. Winston Churchill, Torre Empresarial Piso 5',
  });

  const deliveryUser = await User.create({
    firstName: 'Mateo',
    lastName: 'Peña',
    phone: '809-555-0198',
    email: 'delivery@appcenar.local',
    emailLower: 'delivery@appcenar.local',
    userName: 'delivery',
    userNameLower: 'delivery',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Delivery'),
    roleName: 'Delivery',
    isActive: true,
    isAvailable: true,
  });

  const commerceUser1 = await User.create({
    firstName: 'Frontera Grill',
    lastName: 'Occidental',
    phone: '809-555-0210',
    email: 'commerce@appcenar.local',
    emailLower: 'commerce@appcenar.local',
    userName: 'fronteragrill',
    userNameLower: 'fronteragrill',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Commerce'),
    roleName: 'Commerce',
    isActive: true,
    isAvailable: true,
  });

  const commerce1 = await Commerce.create({
    userId: commerceUser1._id,
    commerceTypeId: typeRestaurants._id,
    name: 'Frontera Grill Occidental',
    phone: '809-555-0210',
    email: 'commerce@appcenar.local',
    logo: '/assets/images/dish_parrillada_1796696716711.jpg',
    openingTime: '11:00',
    closingTime: '23:00',
  });

  const commerceUser2 = await User.create({
    firstName: 'Pizca de Sal',
    lastName: 'Bistró',
    phone: '809-555-0225',
    email: 'pizcadesal@appcenar.local',
    emailLower: 'pizcadesal@appcenar.local',
    userName: 'pizcadesal',
    userNameLower: 'pizcadesal',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Commerce'),
    roleName: 'Commerce',
    isActive: true,
    isAvailable: true,
  });

  const commerce2 = await Commerce.create({
    userId: commerceUser2._id,
    commerceTypeId: typeCafe._id,
    name: 'Pizca de Sal Repostería',
    phone: '809-555-0225',
    email: 'pizcadesal@appcenar.local',
    logo: '/assets/images/dish_tres_leches_1796696716818.jpg',
    openingTime: '08:00',
    closingTime: '21:00',
  });

  const commerceUser3 = await User.create({
    firstName: 'Mercado Fresco',
    lastName: 'RD',
    phone: '809-555-0238',
    email: 'mercadofresco@appcenar.local',
    emailLower: 'mercadofresco@appcenar.local',
    userName: 'mercadofresco',
    userNameLower: 'mercadofresco',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Commerce'),
    roleName: 'Commerce',
    isActive: true,
    isAvailable: true,
  });

  const commerce3 = await Commerce.create({
    userId: commerceUser3._id,
    commerceTypeId: typeMarkets._id,
    name: 'Mercado Fresco Orgánico',
    phone: '809-555-0238',
    email: 'mercadofresco@appcenar.local',
    logo: '/assets/images/type_markets_1796696715441.jpg',
    openingTime: '07:30',
    closingTime: '22:00',
  });

  const commerceUser4 = await User.create({
    firstName: 'Brisas',
    lastName: 'Bebidas',
    phone: '809-555-0244',
    email: 'brisas@appcenar.local',
    emailLower: 'brisas@appcenar.local',
    userName: 'brisasdrinks',
    userNameLower: 'brisasdrinks',
    passwordHash: demoPasswordHash,
    roleId: rolesMap.get('Commerce'),
    roleName: 'Commerce',
    isActive: true,
    isAvailable: true,
  });

  const commerce4 = await Commerce.create({
    userId: commerceUser4._id,
    commerceTypeId: typeDrinks._id,
    name: 'Brisas Artesanales',
    phone: '809-555-0244',
    email: 'brisas@appcenar.local',
    logo: '/assets/images/type_drinks_1796696714963.jpg',
    openingTime: '10:00',
    closingTime: '23:30',
  });

  const catEntradas = await Category.create({
    commerceId: commerce1._id,
    name: 'Entradas',
    description: 'Panes rellenos y bocadillos al carbón',
  });
  const catParrilladas = await Category.create({
    commerceId: commerce1._id,
    name: 'Parrilladas',
    description: 'Cortes premium y tablas para compartir',
  });

  const p1 = await Product.create({
    commerceId: commerce1._id,
    categoryId: catEntradas._id,
    name: 'Hamburguesa Doble Brioche',
    description: 'Doble carne angus a la parrilla, queso cheddar madurado y pan brioche tostado.',
    price: 480,
    photo: '/assets/images/type_restaurants_1796696716085.jpg',
    isActive: true,
  });
  const p2 = await Product.create({
    commerceId: commerce1._id,
    categoryId: catEntradas._id,
    name: 'Alitas de Pollo a la Barbacoa',
    description: 'Alitas glaseadas en salsa barbacoa ahumada con bastones de apio.',
    price: 420,
    photo: '/assets/images/dish_parrillada_1796696716711.jpg',
    isActive: true,
  });
  const p3 = await Product.create({
    commerceId: commerce1._id,
    categoryId: catParrilladas._id,
    name: 'Parrilla Fronteras 1 - 2',
    description: 'Churrasco sellado al carbón, chorizo artesanal, morrones asados y chimichurri.',
    price: 1550,
    photo: '/assets/images/dish_parrillada_1796696716711.jpg',
    isActive: true,
  });

  const catPostres = await Category.create({
    commerceId: commerce2._id,
    name: 'Postres Artesanales',
    description: 'Dulces frescos preparados cada mañana',
  });
  const catCafe = await Category.create({
    commerceId: commerce2._id,
    name: 'Café & Panadería',
    description: 'Café frío de altura y hojaldres recién horneados',
  });

  await Product.create({
    commerceId: commerce2._id,
    categoryId: catPostres._id,
    name: 'Tres Leches de Oreo',
    description: 'Bizcocho húmedo en crema de tres leches con crumble artesanal de cacao.',
    price: 355,
    photo: '/assets/images/dish_tres_leches_1796696716818.jpg',
    isActive: true,
  });
  await Product.create({
    commerceId: commerce2._id,
    categoryId: catCafe._id,
    name: 'Iced Caramel Latte + Croissant',
    description: 'Espresso frío con leche cremosa, caramelo y croissant francés de mantequilla.',
    price: 390,
    photo: '/assets/images/type_cafe_1796696715906.jpg',
    isActive: true,
  });

  const catFrutas = await Category.create({
    commerceId: commerce3._id,
    name: 'Canasta Fresca',
    description: 'Frutas de temporada y panadería rústica',
  });
  await Product.create({
    commerceId: commerce3._id,
    categoryId: catFrutas._id,
    name: 'Canasta Orgánica Familiar',
    description: 'Manzanas rojas, aguacates criollos, espinacas frescas y pan masa madre.',
    price: 890,
    photo: '/assets/images/type_markets_1796696715441.jpg',
    isActive: true,
  });

  const catRefrescos = await Category.create({
    commerceId: commerce4._id,
    name: 'Spritz & Sodas',
    description: 'Bebidas botánicas frías listas para disfrutar',
  });
  await Product.create({
    commerceId: commerce4._id,
    categoryId: catRefrescos._id,
    name: 'Pack Botánico Cítrico (4 uds)',
    description: 'Selección de limonada y naranja sanguina artesanal bien fría.',
    price: 540,
    photo: '/assets/images/type_drinks_1796696714963.jpg',
    isActive: true,
  });

  await Favorite.create({ clientId: clientUser._id, commerceId: commerce1._id });

  const subtotal1 = 480 + 1550;
  const itbis1 = Number(((subtotal1 * 18) / 100).toFixed(2));
  const total1 = Number((subtotal1 + itbis1).toFixed(2));
  await Order.create({
    clientId: clientUser._id,
    commerceId: commerce1._id,
    deliveryId: null,
    addressId: address1._id,
    addressName: 'Casa',
    addressDescription: 'Calle Cerro Mar #304, Santo Domingo',
    status: 'Pending',
    subtotal: subtotal1,
    itbisRate: 18,
    itbisAmount: itbis1,
    total: total1,
    items: [
      {
        productId: p1._id,
        productName: 'Hamburguesa Doble Brioche',
        productPhoto: '/assets/images/type_restaurants_1796696716085.jpg',
        unitPrice: 480,
        quantity: 1,
        lineTotal: 480,
      },
      {
        productId: p3._id,
        productName: 'Parrilla Fronteras 1 - 2',
        productPhoto: '/assets/images/dish_parrillada_1796696716711.jpg',
        unitPrice: 1550,
        quantity: 1,
        lineTotal: 1550,
      },
    ],
  });

  const subtotal2 = 420;
  const itbis2 = Number(((subtotal2 * 18) / 100).toFixed(2));
  const total2 = Number((subtotal2 + itbis2).toFixed(2));
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await Order.create({
    clientId: clientUser._id,
    commerceId: commerce1._id,
    deliveryId: deliveryUser._id,
    addressId: address1._id,
    addressName: 'Casa',
    addressDescription: 'Calle Cerro Mar #304, Santo Domingo',
    status: 'Completed',
    subtotal: subtotal2,
    itbisRate: 18,
    itbisAmount: itbis2,
    total: total2,
    createdAt: yesterday,
    updatedAt: yesterday,
    items: [
      {
        productId: p2._id,
        productName: 'Alitas de Pollo a la Barbacoa',
        productPhoto: '/assets/images/dish_parrillada_1796696716711.jpg',
        unitPrice: 420,
        quantity: 1,
        lineTotal: 420,
      },
    ],
  });
}
