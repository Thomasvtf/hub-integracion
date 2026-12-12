# 🔄 Hub de Integración

Orquestador de órdenes desarrollado con **Next.js**, **Prisma** y **PostgreSQL**. Gestiona la validación de inventario de forma transaccional y coordina la comunicación con servicios externos (**Go** y **PHP**), registrando logs detallados para permitir reintentos selectivos ante fallos.

## 🛠️ Stack Tecnológico

* **Framework:** Next.js (App Router) & TypeScript
* **Base de Datos:** PostgreSQL (alojada en Render)
* **ORM:** Prisma
* **Validación:** Zod

## 🚀 Configuración y Ejecución Local

1. **Instalar dependencias:**
   ```bash
   npm install

2. **Configurar variables de entorno:**
Crea un archivo .env en la raíz del proyecto (basándote en .env.example) con tu cadena de conexión de PostgreSQL en Render:

    DATABASE_URL="postgresql://tu_usuario:tu_password@tu_host:5432/tu_base_de_datos"

3. **Sincronizar esquema y generar cliente Prisma:**
    ```bash
    npx prisma db push

4. **Poblar datos iniciales (seed):**
Carga los productos de prueba y enciende los servicios GO y PHP:
    ```bash
    npx tsx prisma/seed.ts

> 💡 **Nota sobre los comandos:** `db push` y `seed.ts` solo se ejecutan una vez para inicializar la nube o tras cambiar el esquema. Al clonar en un PC nuevo, basta con correr `npx prisma generate` tras instalar dependencias y usar `npm run dev` en el día a día.

5. **Iniciar servidor de desarrollo:**
    ```bash 
    npm run dev
El proyecto estará disponible en http://localhost:3000.

## 🏗️ Estructura del Proyecto**
* **app/: Contiene las rutas de la interfaz y los endpoints de la API.**

* **lib/: Lógica auxiliar, incluyendo la instancia única de Prisma (lib/prisma.ts).**

* **prisma/:**

    * schema.prisma: Definición de las 4 tablas de la base de datos.

    * seed.ts: Script idempotente para poblar datos iniciales.

**⚠️ Logs y Reintentos**
En caso de fallos en la comunicación con servicios externos (GO o PHP), el sistema registra logs detallados en la tabla LogIntegracion. Esto permite identificar exactamente qué servicio falló y ejecutar reintentos selectivos sin duplicar operaciones exitosas.