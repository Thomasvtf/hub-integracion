import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // 1. Productos de prueba
  await prisma.producto.upsert({
    where: { sku: "TEC-001" },
    update: {},
    create: { nombre: "Teclado Mecánico RGB", sku: "TEC-001", stock: 15, precio: 85.0 },
  });

  await prisma.producto.upsert({
    where: { sku: "MOU-002" },
    update: {},
    create: { nombre: "Mouse Inalámbrico Pro", sku: "MOU-002", stock: 8, precio: 45.5 },
  });

  // 2. Estado inicial de los servicios
  await prisma.estadoServicio.upsert({
    where: { nombreServicio: "GO" },
    update: { activo: true },
    create: { nombreServicio: "GO", activo: true },
  });

  await prisma.estadoServicio.upsert({
    where: { nombreServicio: "PHP" },
    update: { activo: true },
    create: { nombreServicio: "PHP", activo: true },
  });

  const passwordHash = await bcrypt.hash("123", 10);

  await prisma.usuario.upsert({
    where: { email: "operador@hub.com" },
    update: { password: passwordHash },
    create: {
      nombre: "Thomas Vargas",
      email: "operador@hub.com",
      password: passwordHash,
      rol: "OPERADOR",
      iniciales: "LG",
    },
  });

  console.log("✅ Base de datos poblada correctamente.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });