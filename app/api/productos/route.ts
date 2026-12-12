import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
    try {
        const productos = await prisma.producto.findMany({
            orderBy: {
                nombre: 'asc',
            },
        });

        return NextResponse.json(productos);
    } catch (error) {
        console.error('Error al obtener productos:', error);
        return NextResponse.json(
            { error: 'Error interno al consultar el catálogo de productos' },
            { status: 500 }
        );
    }
}