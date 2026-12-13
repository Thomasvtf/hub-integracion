import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verificarTokenSesion } from "@/lib/auth";


const crearOrdenSchema = z.object({
    numeroOrden: z.string().min(1, "El número de orden es obligatorio"),
    sku: z.string().min(1, "El SKU es obligatorio"),
    cantidad: z
        .number()
        .int("La cantidad debe ser un número entero")
        .positive("La cantidad debe ser mayor a 0")
        .max(50, "Máximo 50 unidades por orden"),
});

export async function POST(request: NextRequest) {
    const token = request.cookies.get("hub_session")?.value;
    const sesion = verificarTokenSesion(token);

    if (!sesion) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    try {
        const body = await request.json();
        const datos = crearOrdenSchema.parse(body);

        // 1. Idempotencia: verificar si la orden ya existe
        const ordenExistente = await prisma.orden.findUnique({
            where: { numeroOrden: datos.numeroOrden },
        });
        if (ordenExistente) {
            return NextResponse.json({ mensaje: "Orden ya procesada", orden: ordenExistente }, { status: 200 });
        }

        // 2. Transacción de inventario y creación de orden
        const nuevaOrden = await prisma.$transaction(async (tx) => {
            const producto = await tx.producto.findUnique({ where: { sku: datos.sku } });

            if (!producto) throw new Error("PRODUCTO_NO_EXISTE");
            if (producto.stock < datos.cantidad) throw new Error("STOCK_INSUFICIENTE");

            await tx.producto.update({
                where: { sku: datos.sku },
                data: { stock: { decrement: datos.cantidad } },
            });

            return await tx.orden.create({
                data: {
                    numeroOrden: datos.numeroOrden,
                    productoId: producto.id,
                    cantidad: datos.cantidad,
                    total: producto.precio * datos.cantidad,
                },
            });
        });
        // 3. Orquestación con servicios externos (GO y PHP)
        const servicios = await prisma.estadoServicio.findMany({
            where: { nombreServicio: { in: ["GO", "PHP"] } },
        });

        let huboFallos = false;

        for (const nombre of ["GO", "PHP"]) {
            const config = servicios.find((s) => s.nombreServicio === nombre);
            const estaActivo = config?.activo ?? false;

            if (estaActivo) {
                await prisma.logIntegracion.create({
                    data: {
                        ordenId: nuevaOrden.id,
                        servicio: nombre,
                        estado: "EXITOSO",
                        mensaje: `Orden ${datos.numeroOrden} sincronizada con ${nombre}`,
                    },
                });
            } else {
                huboFallos = true;
                await prisma.logIntegracion.create({
                    data: {
                        ordenId: nuevaOrden.id,
                        servicio: nombre,
                        estado: "FALLIDO",
                        mensaje: `Servicio ${nombre} inactivo o sin respuesta`,
                    },
                });
            }
        }

        const ordenFinal = await prisma.orden.update({
            where: { id: nuevaOrden.id },
            data: { estado: huboFallos ? "CON_ERRORES" : "COMPLETADA" },
            include: { logs: true },
        });

        return NextResponse.json(ordenFinal, { status: 201 });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: error.issues }, { status: 400 });
        }
        if (error instanceof Error) {
            if (error.message === "PRODUCTO_NO_EXISTE") {
                return NextResponse.json({ error: "El SKU no existe" }, { status: 404 });
            }
            if (error.message === "STOCK_INSUFICIENTE") {
                return NextResponse.json({ error: "Stock insuficiente" }, { status: 409 });
            }
        }
        return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    const token = request.cookies.get("hub_session")?.value;
    const sesion = verificarTokenSesion(token);

    if (!sesion) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const estado = searchParams.get("estado"); // Devuelve texto o null

    const ordenes = await prisma.orden.findMany({
        where: estado ? { estado } : undefined, // 🔄 Si hay texto filtra; si es null pasa undefined
        orderBy: { creadaEn: "desc" },
        include: {
            producto: true,
            logs: true,
        },
    });

    return NextResponse.json(ordenes, { status: 200 });
}