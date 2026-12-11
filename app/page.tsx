"use client";
import { useEffect, useState } from "react";

export default function DashboardOrdenes() {
  const [ordenes, setOrdenes] = useState<any[]>([]);

  const cargarOrdenes = async () => {
    const res = await fetch("/api/ordenes");
    setOrdenes(await res.json());
  };

  const reintentarOrden = async (id: number) => {
    await fetch(`/api/ordenes/${id}/reintentar`, { method: "POST" });
    await cargarOrdenes(); // 🔄 Actualiza la lista en pantalla
  };

  const crearOrdenPrueba = async () => {
    const numeroOrden = `ORD-00${ordenes.length + 1}`;

    await fetch("/api/ordenes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        numeroOrden,
        sku: "TEC-001",
        cantidad: 2,
      }),
    });

    await cargarOrdenes(); // 🔄 Refresca la lista en pantalla
  };

  const [servicios, setServicios] = useState<any[]>([]);

  const cargarServicios = async () => {
    const res = await fetch("/api/servicios");
    setServicios(await res.json());
  };

  const toggleServicio = async (id: number, activoActual: boolean) => {
    await fetch("/api/servicios", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, activo: !activoActual }),
    });
    await cargarServicios();
  };

  useEffect(() => {
    cargarOrdenes();
    cargarServicios();
    }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-8">
      <div className="flex justify-between items-center max-w-4xl mb-6">
        <h1 className="text-2xl font-bold">📦 Hub de Integración - Órdenes</h1>
        <div className="flex gap-3 mb-6">
          {servicios.map((srv) => (
            <button
              key={srv.id}
              onClick={() => toggleServicio(srv.id, srv.activo)}
              className={`px-4 py-2 rounded-lg font-semibold text-sm cursor-pointer ${srv.activo ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                }`}
            >
              🔌 {srv.nombreServicio}: {srv.activo ? "ACTIVO" : "INACTIVO"}
            </button>
          ))}
        </div>
        <button
          onClick={crearOrdenPrueba}
          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 rounded-lg cursor-pointer"
        >
          ➕ Nueva Orden
        </button>
      </div>
      <div className="grid gap-4 max-w-4xl">
        {ordenes.map((orden) => (
          <div key={orden.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex justify-between items-center">
            <div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-bold text-lg">{orden.numeroOrden}</span>
                <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${orden.estado === "COMPLETADA" ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                  }`}>
                  {orden.estado}
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                {orden.producto?.nombre} (x{orden.cantidad}) — Total: ${orden.total}
              </p>
              <div className="flex gap-2 mt-3 flex-wrap">
                {orden.logs?.map((log: any) => (
                  <span key={log.id} className="text-xs bg-slate-800 px-2 py-1 rounded text-slate-300">
                    {log.servicio}: {log.estado}
                  </span>
                ))}
              </div>
            </div>

            {orden.estado === "CON_ERRORES" && (
              <button
                onClick={() => reintentarOrden(orden.id)}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                🔄 Reintentar
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}