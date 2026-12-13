import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verificarTokenSesion } from "@/lib/auth";


export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const token = request.cookies.get("hub_session")?.value;
    const sesion = verificarTokenSesion(token);

    if (!sesion) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const { id } = await params;

    const orden = await prisma.orden.findUnique({
        where: { id: Number(id) },
        include: { logs: true },
    });

    // 1. Verificar que la orden exista
    if (!orden) {
        return NextResponse.json({ error: "Orden no encontrada" }, { status: 404 });
    }

    // 2. Filtrar servicios que fallaron y aún no tienen ningún éxito
    const exitosos = new Set(
        orden.logs.filter((log) => log.estado === "EXITOSO").map((log) => log.servicio)
    );

    const serviciosUnicos = [
        ...new Set(
            orden.logs
                .filter((log) => log.estado === "FALLIDO" && !exitosos.has(log.servicio))
                .map((log) => log.servicio)
        ),
    ];

    // 🛡️ Si ya no quedan pendientes, detenemos el flujo aquí
    if (serviciosUnicos.length === 0) {
        return NextResponse.json(
            { mensaje: "La orden no tiene servicios pendientes por reintentar" },
            { status: 200 }
        );
    }

    const estadosActuales = await prisma.estadoServicio.findMany({
        where: { nombreServicio: { in: serviciosUnicos } },
    });

    let siguenFallando = false;

    for (const nombre of serviciosUnicos) {
        const config = estadosActuales.find((s) => s.nombreServicio === nombre);
        const estaActivo = config?.activo ?? false;

        await prisma.logIntegracion.create({
            data: {
                ordenId: orden.id,
                servicio: nombre,
                estado: estaActivo ? "EXITOSO" : "FALLIDO",
                mensaje: estaActivo
                    ? `Reintento exitoso para orden ${orden.numeroOrden} con ${nombre}`
                    : `Reintento fallido: ${nombre} sigue inactivo`,
            },
        });

        if (!estaActivo) siguenFallando = true;
    }

    // 3. Actualizar estado general de la orden
    const ordenActualizada = await prisma.orden.update({
        where: { id: orden.id },
        data: { estado: siguenFallando ? "CON_ERRORES" : "COMPLETADA" },
        include: { logs: true },
    });

    return NextResponse.json(ordenActualizada, { status: 200 });
}   