import { NextResponse, NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verificarTokenSesion } from "@/lib/auth";


// 📋 Leer todos los servicios (GO y PHP)
export async function GET(request: NextRequest) {
    const token = request.cookies.get("hub_session")?.value;
    const sesion = verificarTokenSesion(token);

    if (!sesion) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const servicios = await prisma.estadoServicio.findMany({
        orderBy: { id: "asc" },
    });
    return NextResponse.json(servicios);
}

// 🔌 Cambiar el estado activo de un estadoServicio
export async function PATCH(request: NextRequest) {
    const token = request.cookies.get("hub_session")?.value;
    const sesion = verificarTokenSesion(token);

    if (!sesion) {
        return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const { id, activo } = await request.json();

    const servicioActualizado = await prisma.estadoServicio.update({
        where: { id },      // 🎯 Identifica qué servicio modificar (GO o PHP)
        data: { activo },   // 🔄 Guarda el nuevo estado (true o false)
    });

    return NextResponse.json(servicioActualizado);
}