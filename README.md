# 🔄 Hub de Integración

Orquestador de órdenes desarrollado con **Next.js**, **Prisma** y **PostgreSQL**. Gestiona la validación de inventario de forma transaccional, coordina la comunicación con servicios externos (**Go** y **PHP**), protege los endpoints mediante cookies firmadas y registra logs detallados para permitir reintentos selectivos ante fallos.

## 🛠️ Stack Tecnológico

- **Framework:** Next.js (App Router) & TypeScript
- **Base de Datos:** PostgreSQL (alojada en Render)
- **ORM:** Prisma
- **Validación:** Zod
- **Seguridad:** `bcryptjs` (hash de contraseñas) y `crypto` (cookies de sesión `HttpOnly` firmadas)

## 🚀 Configuración y Ejecución Local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Crea un archivo `.env` en la raíz del proyecto (basándote en `.env.example`) con tu cadena de conexión de PostgreSQL y una clave secreta para firmar las sesiones:
   ```env
   DATABASE_URL="postgresql://tu_usuario:tu_password@tu_host:5432/tu_base_de_datos"
   SESSION_SECRET="tu_clave_secreta_segura"
   ```
   Puedes generar un valor seguro para `SESSION_SECRET` con:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. **Sincronizar esquema y generar cliente Prisma:**
   ```bash
   npx prisma db push
   ```

4. **Poblar datos iniciales (seed):**
   Carga los productos de prueba, el usuario operador (`operador@hub.com` con contraseña encriptada) y enciende los servicios GO y PHP:
   ```bash
   npx tsx prisma/seed.ts
   ```

> 💡 **Nota sobre los comandos:** `db push` y `seed.ts` solo se ejecutan una vez para inicializar la nube o tras cambiar el esquema. Al clonar en un PC nuevo, basta con correr `npx prisma generate` tras instalar dependencias y usar `npm run dev` en el día a día.

5. **Iniciar servidor de desarrollo:**
   ```bash
   npm run dev
   ```
   El proyecto estará disponible en `http://localhost:3000`.

## 🏗️ Estructura del Proyecto

- **`app/`:** Rutas de la interfaz y endpoints de la API (`app/api/`). Las rutas privadas (`/api/ordenes`, `/api/ordenes/[id]/reintentar`, `/api/productos` y `/api/servicios`) validan la cookie `hub_session` y responden `401` si no hay sesión activa; `/api/login` y `/api/logout` gestionan el inicio y cierre de sesión.
- **`lib/`:** Lógica auxiliar:
  - `lib/prisma.ts`: Instancia única de Prisma.
  - `lib/auth.ts`: Firma y verificación de tokens de sesión con `SESSION_SECRET`.
- **`prisma/`:**
  - `schema.prisma`: Definición de las 4 tablas de la base de datos.
  - `seed.ts`: Script idempotente para poblar datos iniciales y encriptar contraseñas.

## ⚠️ Logs y Reintentos

En caso de fallos en la comunicación con servicios externos (GO o PHP), el sistema registra logs detallados en la tabla `LogIntegracion`. Desde el panel puedes consultar el historial de intentos por orden para identificar exactamente qué servicio falló y ejecutar reintentos selectivos sin duplicar operaciones exitosas.
