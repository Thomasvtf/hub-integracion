import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const productos = await prisma.producto.findMany({
    orderBy: { id: "asc" },
  });
  return NextResponse.json(productos, { status: 200 });
}

const reabastecerSchema = z.object({
  sku: z.string().min(1),
  cantidad: z.number().int().positive().max(100),
});

export async function PATCH(request: Request) {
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