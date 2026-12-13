import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { verificarTokenSesion } from "@/lib/auth";




export async function GET(request: NextRequest) {
  const token = request.cookies.get("hub_session")?.value;
  const sesion = verificarTokenSesion(token);

  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const productos = await prisma.producto.findMany({
    orderBy: { id: "asc" },
  });
  return NextResponse.json(productos, { status: 200 });
}

const reabastecerSchema = z.object({
  sku: z.string().min(1),
  cantidad: z.number().int().positive().max(100),
});

export async function PATCH(request: NextRequest) {
  const token = request.cookies.get("hub_session")?.value;
  const sesion = verificarTokenSesion(token);

  if (!sesion) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const body = await request.json();
    const { sku, cantidad } = reabastecerSchema.parse(body);

    const productoActualizado = await prisma.producto.update({
      where: { sku },
      data: {
        stock: { increment: cantidad },
      },
    });

    return NextResponse.json(productoActualizado, { status: 200 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "No se pudo actualizar el stock" }, { status: 500 });
  }
}