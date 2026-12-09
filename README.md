# AppCenar

Proyecto final de Programación Web. AppCenar es una plataforma para gestionar pedidos y entregas a domicilio entre clientes, comercios, repartidores (delivery) y administradores.

El proyecto está organizado bajo el patrón MVC manteniendo desacoplada la **API REST** (`/api`) de la **aplicación web** (`/app`).

## Tecnologías utilizadas

- **Backend / API:** Node.js, Express.js, Mongoose (MongoDB), JWT (`jsonwebtoken`), `express-validator`, Multer, Nodemailer.
- **Frontend Web:** Express + Handlebars (`hbs`), Bootstrap 5.
- **Base de datos:** MongoDB (compatible con MongoDB Atlas, instancia local o entorno de pruebas con `mongodb-memory-server`).

## Estructura del proyecto

```text
├── api/                  # API REST desacoplada (modelos, controladores, rutas, middlewares, seeds)
│   ├── config/           # Configuración de entorno y conexión a MongoDB
│   ├── controllers/      # Lógica de negocio por módulo (Auth, Account, Client, Commerce, Delivery, Admin)
│   ├── middlewares/      # Validación JWT Bearer, control de roles y carga de archivos
│   ├── models/           # Esquemas y modelos Mongoose
│   ├── routes/           # Definición de endpoints REST
│   ├── services/         # Seed inicial y envío de correos
│   └── server.js         # Arranque independiente del API
├── app/                  # Aplicación Web MVC (vistas Handlebars y controladores web)
│   ├── controllers/      # Controladores web que consumen el API por HTTP
│   ├── middlewares/      # Manejo de sesión en cookies HttpOnly y protección por rol
│   ├── routes/           # Rutas de vistas web
│   ├── services/         # Cliente HTTP hacia el API
│   ├── views/            # Plantillas .hbs organizadas por rol
│   └── server.js         # Arranque independiente de la app web
├── public/               # Hojas de estilo e imágenes estáticas
├── scripts/              # Script de verificación de sintaxis y vistas
├── server.js             # Servidor unificado (útil para despliegue simple en un solo puerto)
├── railway.json          # Configuración de despliegue en Railway
└── .env.example          # Plantilla de variables de entorno
```

## Configuración e instalación local

1. Clonar el repositorio e instalar dependencias:

   ```bash
   npm install
   ```

2. Crear el archivo `.env` a partir de `.env.example`:

   ```bash
   cp .env.example .env
   ```

3. Configurar la base de datos en `.env`:
   - **Con MongoDB externo / Atlas:** colocar la cadena de conexión en `MONGODB_URI_DEV` (y `MONGODB_URI_QA` si se usa el entorno QA).
   - **En local sin instalar MongoDB:** dejar vacías las variables `MONGODB_URI*` para que arranque una instancia local persistente en `./data/`. En equipos Linux/Windows sin instrucciones AVX, agregar `MONGOMS_VERSION=4.4.18` o conectar a MongoDB Atlas.

4. (Opcional) Configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASS` para envío real de correos. Si se dejan vacíos, los enlaces de activación y restablecimiento de contraseña se imprimen en la consola del servidor.

## Comandos de ejecución

### Modo separado (API y Web App independientes)

Abrir dos terminales:

```bash
# Terminal 1: API REST (puerto 4000 por defecto)
npm run dev:api

# Terminal 2: Aplicación Web (puerto 5173 por defecto)
npm run dev:app
```

Asegurarse de tener `API_BASE_URL=http://127.0.0.1:4000/api` en `.env`.

### Modo unificado

```bash
# Entorno development (puerto 3000)
npm run dev

# Entorno QA con base de datos independiente
npm run dev:qa
```

### Verificación de código y vistas

```bash
npm run lint
```

## Despliegue en Railway

1. Subir el código fuente a un repositorio de GitHub.
2. En [Railway](https://railway.app), crear un nuevo proyecto desde el repositorio (**Deploy from GitHub repo**).
3. Conectar una base de datos MongoDB:
   - Puede ser una cadena de **MongoDB Atlas** en la variable `MONGODB_URI`, o
   - El servicio **MongoDB** de Railway (expone `MONGO_URL`, detectada automáticamente).
4. Configurar las variables de entorno del servicio en Railway:
   - `NODE_ENV=production`
   - `MONGODB_URI` (o `MONGO_URL`)
   - `JWT_SECRET` (clave secreta segura para firmar tokens)
   - `DEFAULT_ADMIN_PASSCODE` (contraseña inicial del administrador por defecto y cuentas de prueba)
   - `APP_URL` (URL pública generada por Railway, por ejemplo `https://tu-proyecto.up.railway.app`)
5. Railway tomará el archivo `railway.json` (`npm start` y healthcheck en `/api/health`) y levantará la aplicación en el puerto asignado automáticamente.

> Si se desea desplegar la API y el frontend en dos servicios distintos de Railway, usar `npm run start:api` en el servicio del API y `npm run start:app` en el servicio web indicando `API_BASE_URL` con la URL del API.

## Acceso de administrador y datos iniciales

Al iniciar por primera vez, el sistema crea automáticamente los roles (`Admin`, `Client`, `Delivery`, `Commerce`), la configuración base (`ITBIS = 18`), tipos de comercios, cuentas de demostración y el administrador principal:

- **Usuario:** `admin`
- **Correo:** `admin@appcenar.local`
- **Contraseña:** la configurada en `DEFAULT_ADMIN_PASSCODE` (si no se define antes del despliegue, la pantalla `/login` muestra el formulario de configuración inicial para establecerla en el primer acceso).

Cuentas de prueba adicionales incluidas en el seed inicial (comparten la contraseña inicial si se marca la opción al configurarla):

- **Cliente:** `cliente` (`client@appcenar.local`)
- **Delivery:** `delivery` (`delivery@appcenar.local`)
- **Comercios:** `fronteragrill`, `pizcadesal`, `mercadofresco`, `brisasdrinks`

## Módulos principales

- **Auth y Account (`/api/auth`, `/api/account`):** login con usuario o correo, emisión de JWT Bearer, registro de clientes/deliveries (inactivos hasta confirmar correo con token de un solo uso), registro de comercios, recuperación/restablecimiento de contraseña y edición de perfil con carga de imagen.
- **Cliente (`/api/client`):** exploración por tipos de comercio, búsqueda por nombre, gestión de favoritos, catálogo por categorías, carrito con cálculo de ITBIS vigente, checkout y CRUD de direcciones.
- **Comercio (`/api/commerce`):** listado de pedidos ordenado por fecha, asignación automática de repartidor disponible (cambia el pedido a `InProgress` y responde `409 Conflict` si no hay delivery libre), y CRUD de categorías y productos.
- **Delivery (`/api/delivery`):** consulta de pedidos asignados (la dirección de entrega solo es visible mientras el pedido está `InProgress` y se oculta al completarlo) y finalización de entregas.
- **Administrador (`/api/admin`):** dashboard con métricas del sistema y del día, gestión paginada/filtrable de clientes, deliveries y comercios, configuración de `ITBIS`, CRUD de administradores (protegiendo el admin por defecto y la sesión actual) y CRUD de tipos de comercio con eliminación en cascada.
