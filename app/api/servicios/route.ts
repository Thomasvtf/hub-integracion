import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// 📋 Leer todos los servicios (GO y PHP)
export async function GET() {
    const servicios = await prisma.estadoServicio.findMany({
        orderBy: { id: "asc" },
    });
    return NextResponse.json(servicios);
}

// 🔌 Cambiar el estado activo de un estadoServicio
export async function PATCH(request: Request) {
    const { id, activo } = await request.json();

    const servicioActualizado = await prisma.estadoServicio.update({
        where: { id },      // 🎯 Identifica qué servicio modificar (GO o PHP)
        data: { activo },   // 🔄 Guarda el nuevo estado (true o false)
    });

    return NextResponse.json(servicioActualizado);
}