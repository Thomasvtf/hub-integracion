"use client";
import { useEffect, useState } from "react";

type UsuarioSesion = {
  nombre: string;
  email: string;
  rol: "OPERADOR";
  iniciales: string;
};

export default function DashboardOrdenes() {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [emailLogin, setEmailLogin] = useState("operador@hub.com");
  const [passwordLogin, setPasswordLogin] = useState("123");
  const [errorLogin, setErrorLogin] = useState("");

  const [ordenes, setOrdenes] = useState<any[]>([]);
  const [servicios, setServicios] = useState<any[]>([]);
  const [latenciaApi, setLatenciaApi] = useState<number>(18);
  const [productos, setProductos] = useState<any[]>([]);
  const [skuSeleccionado, setSkuSeleccionado] = useState("");
  const [cantidad, setCantidad] = useState(1);
  const [procesando, setProcesando] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState<"TODAS" | "COMPLETADA" | "CON_ERRORES" | "PENDIENTE">("TODAS");
  const [busqueda, setBusqueda] = useState("");
  const [ordenAbiertaId, setOrdenAbiertaId] = useState<number | null>(null);

  useEffect(() => {
    const sesionGuardada = localStorage.getItem("hub_usuario");
    if (sesionGuardada) {
      setUsuario(JSON.parse(sesionGuardada));
    }
  }, []);

  const iniciarSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLogin("");

    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailLogin.trim(),
          password: passwordLogin,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorLogin(data.error || "Credenciales inválidas.");
        return;
      }

      setUsuario(data);
      localStorage.setItem("hub_usuario", JSON.stringify(data));
    } catch {
      setErrorLogin("No se pudo conectar con el servidor.");
    }
  };

  const cerrarSesion = async () => {
    try {
      await fetch("/api/logout", { method: "POST" });
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
    } finally {
      localStorage.removeItem("hub_usuario");
      setUsuario(null);
    }
  };

  const fetchProtegido = async (url: string, options?: RequestInit) => {
    const res = await fetch(url, options);

    if (res.status === 401) {
      localStorage.removeItem("hub_usuario");
      setUsuario(null);
      setErrorLogin("Tu sesión expiró. Inicia sesión de nuevo.");
      return null;
    }

    return res;
  };

  const cargarOrdenes = async () => {
    const res = await fetchProtegido("/api/ordenes");
    if (!res) return;
    setOrdenes(await res.json());
  };

  const cargarServicios = async () => {
    const inicio = performance.now();
    const res = await fetch("/api/servicios");
    const data = await res.json();
    const fin = performance.now();
    setLatenciaApi(Math.max(1, Math.round(fin - inicio)));
    setServicios(data);
  };

  const cargarProductos = async () => {
    const res = await fetch("/api/productos");
    const data = await res.json();
    setProductos(data);
    if (data.length > 0 && !skuSeleccionado) {
      setSkuSeleccionado(data[0].sku);
    }
  };

  useEffect(() => {
    if (usuario) {
      cargarOrdenes();
      cargarServicios();
      cargarProductos();
    }
  }, [usuario]);

  const toggleServicio = async (id: number, activoActual: boolean) => {
    await fetch("/api/servicios", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, activo: !activoActual }),
    });
    await cargarServicios();
  };

  const reintentarOrden = async (id: number) => {
    setOrdenes((prev) =>
      prev.map((o) => (o.id === id ? { ...o, estado: "PENDIENTE" } : o))
    );
    await fetch(`/api/ordenes/${id}/reintentar`, { method: "POST" });
    await Promise.all([cargarOrdenes(), cargarProductos()]);
  };

  const crearOrden = async (e: React.FormEvent) => {
    e.preventDefault();
    if (procesando) return;
    setProcesando(true);

    const numeroOrden = `ORD-${String(ordenes.length + 1).padStart(3, "0")}`;
    const prod = productos.find((p) => p.sku === skuSeleccionado);

    const ordenTemporal = {
      id: Date.now(),
      numeroOrden,
      cantidad,
      total: (prod?.precio || 0) * cantidad,
      estado: "PENDIENTE",
      creadaEn: new Date().toISOString(),
      producto: prod,
      logs: [],
    };
    setOrdenes((prev) => [ordenTemporal, ...prev]);

    await fetch("/api/ordenes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        numeroOrden,
        sku: skuSeleccionado,
        cantidad,
      }),
    });

    setCantidad(1);
    await Promise.all([cargarOrdenes(), cargarProductos()]);
    setProcesando(false);
  };

  const reabastecerStock = async () => {
    if (!skuSeleccionado || procesando) return;
    setProcesando(true);

    const res = await fetchProtegido("/api/productos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku: skuSeleccionado,
        cantidad: 10,
      }),
    });

    if (!res) {
      setProcesando(false);
      return;
    }

    await cargarProductos();
    setProcesando(false);
  };

  const formatearFecha = (orden: any) => {
    if (!orden.creadaEn) return "Sin fecha registrada";
    return new Date(orden.creadaEn).toLocaleString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  if (!usuario) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-surface border border-outline rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined">deployed_code</span>
            </div>
            <div>
              <h1 className="font-headline font-bold text-lg">Hub de Integración</h1>
              <p className="text-xs text-on-surface-variant">Inicia sesión para gestionar órdenes</p>
            </div>
          </div>

          <form onSubmit={iniciarSesion} className="space-y-4">
            <div>
              <label className="block text-xs text-on-surface-variant mb-1">Correo institucional</label>
              <input
                type="email"
                required
                value={emailLogin}
                onChange={(e) => setEmailLogin(e.target.value)}
                className="w-full bg-surface-container-low border border-outline rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-on-surface-variant mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={passwordLogin}
                onChange={(e) => setPasswordLogin(e.target.value)}
                className="w-full bg-surface-container-low border border-outline rounded-lg px-3 py-2 text-sm focus:border-primary focus:outline-none"
              />
            </div>

            {errorLogin && <p className="text-xs text-error">{errorLogin}</p>}

            <button
              type="submit"
              className="w-full bg-primary hover:opacity-90 text-on-primary font-semibold py-2.5 rounded-lg text-sm cursor-pointer"
            >
              Entrar al Panel
            </button>
          </form>

          <div className="border-t border-outline pt-4 space-y-2">
            <p className="text-[11px] text-on-surface-variant uppercase tracking-wider font-semibold">
              Acceso rápido de prueba
            </p>
            <button
              type="button"
              onClick={() => {
                setEmailLogin("operador@hub.com");
                setPasswordLogin("123");
              }}
              className="w-full p-2.5 rounded-lg bg-surface-container-low border border-outline hover:border-primary text-left text-xs cursor-pointer flex items-center justify-between"
            >
              <div>
                <p className="font-semibold">Operador · Thomas Vargas</p>
                <p className="text-[11px] text-on-surface-variant">operador@hub.com · Acceso total</p>
              </div>
              <span className="font-mono text-[10px] text-secondary">Autocompletar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalOrdenes = ordenes.length;
  const ordenesExitosas = ordenes.filter((o) => o.estado === "COMPLETADA").length;
  const ordenesConError = ordenes.filter((o) => o.estado === "CON_ERRORES").length;
  const ordenesPendientes = ordenes.filter((o) => o.estado === "PENDIENTE").length;

  const tasaExito = totalOrdenes > 0 ? ((ordenesExitosas / totalOrdenes) * 100).toFixed(1) : "0.0";
  const tasaError = totalOrdenes > 0 ? ((ordenesConError / totalOrdenes) * 100).toFixed(1) : "0.0";

  const hace24Horas = Date.now() - 24 * 60 * 60 * 1000;
  const ordenesUltimas24h = ordenes.filter((o) =>
    o.creadaEn ? new Date(o.creadaEn).getTime() >= hace24Horas : true
  );
  const montoUltimas24h = ordenesUltimas24h.reduce((acum, o) => acum + o.total, 0);

  const serviciosActivos = servicios.filter((s) => s.activo).length;

  const ordenesFiltradas = ordenes.filter((orden) => {
    const coincideEstado = filtroEstado === "TODAS" || orden.estado === filtroEstado;
    const texto = busqueda.toLowerCase();
    const coincideBusqueda =
      orden.numeroOrden.toLowerCase().includes(texto) ||
      orden.producto?.nombre.toLowerCase().includes(texto) ||
      orden.producto?.sku.toLowerCase().includes(texto);

    return coincideEstado && coincideBusqueda;
  });

  const productoActual = productos.find((p) => p.sku === skuSeleccionado);
  const stockDisponible = productoActual?.stock ?? 1;
  const totalEstimado = (productoActual?.precio || 0) * cantidad;

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-background text-on-background flex flex-col">
      <header className="border-b border-outline bg-surface px-gutter-lg py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-lg">deployed_code</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-headline font-bold text-base">Hub de Integración</span>
            <span className="text-on-surface-variant">·</span>
            <span className="text-secondary font-semibold text-sm">Órdenes</span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-success-container/50 text-success border border-success/30 px-2.5 py-0.5 rounded-full font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            Entorno: Producción
          </span>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <div className="relative w-full sm:w-64">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-base">
              search
            </span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar orden, SKU..."
              className="w-full bg-surface-container-low border border-outline rounded-lg pl-9 pr-3 py-1.5 text-xs focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 bg-surface-container border border-outline rounded-full pl-1.5 pr-2 py-1 shrink-0">
            <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
              {usuario.iniciales}
            </span>
            <div className="hidden md:block leading-tight">
              <p className="text-xs font-medium">{usuario.nombre}</p>
              <p className="text-[10px] font-mono text-secondary">{usuario.rol}</p>
            </div>
            <button
              onClick={cerrarSesion}
              title="Cerrar sesión"
              className="ml-1 text-on-surface-variant hover:text-error flex items-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto p-gutter-lg flex-1 flex flex-col gap-gutter-lg lg:overflow-hidden">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {(() => {
            const ultimas = ordenes.slice(0, 6).reverse();
            const maxTotal = Math.max(...ultimas.map((o) => o.total), 1);
            const puntos =
              ultimas.length > 1
                ? ultimas
                    .map((o, i) => {
                      const x = 2 + (i / (ultimas.length - 1)) * 60;
                      const y = 28 - (o.total / maxTotal) * 22;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(" ")
                : "2,24 62,24";

            return (
              <div className="bg-surface border border-outline rounded-xl p-gutter-md flex flex-col justify-between">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-on-surface-variant">Total Órdenes</span>
                  <span className="material-symbols-outlined text-secondary text-base">receipt_long</span>
                </div>
                <div className="flex items-end justify-between mt-3">
                  <div>
                    <p className="font-mono text-2xl font-bold">{totalOrdenes}</p>
                    <p className="text-xs text-secondary mt-1">Últimas {ultimas.length} órdenes</p>
                  </div>
                  <svg className="w-16 h-8 text-secondary" viewBox="0 0 64 32" fill="none">
                    <polyline
                      points={puntos}
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            );
          })()}

          <div className="bg-surface border border-outline rounded-xl p-gutter-md flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-xs text-on-surface-variant">Tasa de Éxito</span>
              <span className="material-symbols-outlined text-success text-base">check_circle</span>
            </div>
            <div className="flex items-end justify-between mt-3">
              <div>
                <p className="font-mono text-2xl font-bold">{tasaExito}%</p>
                <p className="text-xs text-on-surface-variant mt-1">
                  {ordenesExitosas}/{totalOrdenes} exitosas
                </p>
              </div>
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="14" fill="none" strokeWidth="4" className="stroke-success/20" />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  strokeWidth="4"
                  pathLength="100"
                  strokeDasharray={`${tasaExito} 100`}
                  strokeLinecap="round"
                  className="stroke-success transition-all duration-500"
                />
              </svg>
            </div>
          </div>

          <div
            className={`bg-surface rounded-xl p-gutter-md flex flex-col justify-between border ${
              ordenesConError > 0 ? "border-error/60" : "border-outline"
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="text-xs text-error font-medium">Órdenes con Errores</span>
              <span className="material-symbols-outlined text-error text-base">error</span>
            </div>
            <div className="flex items-end justify-between mt-3">
              <div>
                <p className="font-mono text-2xl font-bold">{ordenesConError}</p>
                <p className="text-xs text-error mt-1">
                  {ordenesConError > 0 ? "● Requiere atención" : "● Sin fallos activos"}
                </p>
              </div>
              <span className="text-xs font-mono bg-error-container/60 text-error px-2 py-0.5 rounded">
                {tasaError}%
              </span>
            </div>
          </div>

          <div className="bg-surface border border-outline rounded-xl p-gutter-md flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-xs text-on-surface-variant">Monto Procesado</span>
              <span className="material-symbols-outlined text-primary text-base">payments</span>
            </div>
            <div className="mt-3">
              <p className="font-mono text-2xl font-bold">${montoUltimas24h.toFixed(2)} USD</p>
              <p className="text-xs text-on-surface-variant mt-1">
                Últimas 24 horas ({ordenesUltimas24h.length} órdenes)
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="uppercase tracking-wider font-semibold text-on-surface-variant">
              Estado de Servicios
            </span>
            <span className="text-on-surface-variant font-mono">
              {serviciosActivos}/{servicios.length} nodos operativos
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {servicios.map((srv) => {
              const esGo = srv.nombreServicio.toUpperCase().includes("GO");
              const latenciaNodo = esGo ? latenciaApi : latenciaApi + 14;
              return (
                <div
                  key={srv.id}
                  className="bg-surface border border-outline rounded-xl p-gutter-md flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 shrink-0 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center text-secondary">
                      <span className="material-symbols-outlined">
                        {esGo ? "inventory_2" : "local_shipping"}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-semibold text-sm">
                          {esGo ? "GO (Inventario & Stock)" : "PHP (Facturación & Despacho)"}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold whitespace-nowrap shrink-0 ${
                            srv.activo
                              ? "bg-success-container text-on-success-container"
                              : "bg-error-container text-on-error-container"
                          }`}
                        >
                          ● {srv.activo ? "ACTIVO" : "INACTIVO"}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5 font-mono">
                        {srv.activo
                          ? `Disponibilidad 100% · Latencia ${latenciaNodo}ms`
                          : "Disponibilidad 0% · Nodo desconectado"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleServicio(srv.id, srv.activo)}
                    aria-label={`Alternar ${srv.nombreServicio}`}
                    className={`w-11 h-6 shrink-0 rounded-full p-0.5 transition cursor-pointer ${
                      srv.activo ? "bg-success" : "bg-surface-container-high border border-outline-variant"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        srv.activo ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg flex-1 min-h-0 items-start">
          <section className="order-2 lg:order-1 lg:col-span-2 flex flex-col lg:h-full lg:min-h-0 space-y-gutter-md">
            <div className="flex flex-wrap gap-6 border-b border-outline">
              {[
                { key: "TODAS", label: "Todas", count: totalOrdenes },
                { key: "COMPLETADA", label: "Completadas", count: ordenesExitosas },
                { key: "CON_ERRORES", label: "Con Errores", count: ordenesConError },
                { key: "PENDIENTE", label: "Pendientes", count: ordenesPendientes },
              ].map((tab) => {
                const activa = filtroEstado === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setFiltroEstado(tab.key as any)}
                    className={`pb-3 text-xs font-semibold flex items-center gap-2 border-b-2 transition cursor-pointer ${
                      activa
                        ? "border-primary text-on-surface"
                        : "border-transparent text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] ${
                        activa
                          ? "bg-primary text-on-primary"
                          : tab.key === "CON_ERRORES" && tab.count > 0
                            ? "bg-error-container text-on-error-container"
                            : "bg-surface-container-high text-on-surface-variant"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-gutter-12 flex-1 lg:overflow-y-auto lg:pr-2">
              {ordenesFiltradas.length === 0 ? (
                <div className="bg-surface border border-outline rounded-xl p-8 text-center text-on-surface-variant text-sm">
                  No hay órdenes existentes
                </div>
              ) : (
                ordenesFiltradas.map((orden) => {
                  const tieneError = orden.estado === "CON_ERRORES";
                  const esPendiente = orden.estado === "PENDIENTE";
                  const totalLogs = orden.logs?.length || 0;
                  const intentos = Math.ceil(totalLogs / 2);
                  const ultimosLogs = orden.logs?.slice(-2) || [];

                  return (
                    <div
                      key={orden.id}
                      className={`bg-surface rounded-xl p-gutter-md space-y-3 border ${
                        tieneError
                          ? "border-error/40"
                          : esPendiente
                            ? "border-warning/40"
                            : "border-outline"
                      }`}
                    >
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-bold text-sm">{orden.numeroOrden}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold whitespace-nowrap ${
                              tieneError
                                ? "bg-error-container text-on-error-container"
                                : esPendiente
                                  ? "bg-warning-container text-warning"
                                  : "bg-success-container text-on-success-container"
                            }`}
                          >
                            ● {orden.estado}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-on-surface-variant">
                          {formatearFecha(orden)}
                        </span>
                      </div>

                      <div className="flex justify-between items-start gap-4">
                        <div>
                          <p className="font-semibold text-sm">
                            {orden.producto?.nombre} (x{orden.cantidad})
                          </p>
                          <p className="font-mono text-xs text-on-surface-variant mt-0.5">
                            SKU-{orden.producto?.sku}
                          </p>
                        </div>
                        <p className="font-mono font-bold text-base whitespace-nowrap">
                          ${orden.total.toFixed(2)} USD
                        </p>
                      </div>

                      <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {ultimosLogs.map((log: any) => {
                            const ok = log.estado === "EXITOSO";
                            return (
                              <span
                                key={log.id}
                                className={`text-[11px] font-mono px-2 py-0.5 rounded font-semibold ${
                                  ok
                                    ? "bg-success-container/60 text-success"
                                    : "bg-error-container/60 text-error"
                                }`}
                              >
                                {log.servicio}: {log.estado}
                              </span>
                            );
                          })}

                          {intentos > 1 && (
                            <button
                              type="button"
                              title={(orden.logs || [])
                                .map((l: any, i: number) => `Intento ${Math.floor(i / 2) + 1} · ${l.servicio}: ${l.estado}`)
                                .join("\n")}
                              onClick={() =>
                                setOrdenAbiertaId((prev) => (prev === orden.id ? null : orden.id))
                              }
                              className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-container-high border border-outline hover:border-primary text-on-surface-variant cursor-pointer transition"
                            >
                              🔄 {intentos} intentos {ordenAbiertaId === orden.id ? "▲" : "▼"}
                            </button>
                          )}
                        </div>
                        {ordenAbiertaId === orden.id && (
                          <div className="mt-2 pt-2 border-t border-outline space-y-1.5 w-full">
                            <p className="text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">
                              Historial de intentos
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {(orden.logs || []).map((log: any, index: number) => {
                                const numIntento = Math.floor(index / 2) + 1;
                                const ok = log.estado === "EXITOSO";
                                return (
                                  <span
                                    key={log.id}
                                    className={`text-[11px] font-mono px-2 py-0.5 rounded font-semibold ${
                                      ok
                                        ? "bg-success-container/60 text-success"
                                        : "bg-error-container/60 text-error"
                                    }`}
                                  >
                                    #{numIntento} · {log.servicio}: {log.estado}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {tieneError ? (
                          <button
                            onClick={() => reintentarOrden(orden.id)}
                            className="inline-flex items-center gap-1.5 bg-warning-container border border-warning/40 hover:opacity-90 text-warning font-semibold text-xs px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">refresh</span>
                            Reintentar Orden
                          </button>
                        ) : esPendiente ? (
                          <span className="text-xs text-warning font-mono">Despachando...</span>
                        ) : (
                          <span className="text-xs text-on-surface-variant">Sincronizado</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <aside className="order-1 lg:order-2 bg-surface border border-outline rounded-xl p-gutter-lg">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="font-headline text-base font-bold">Crear Nueva Orden</h2>
                <p className="text-xs text-on-surface-variant mt-0.5">Despacho directo a GO & PHP</p>
              </div>
              <span className="material-symbols-outlined text-secondary text-xl">shopping_cart</span>
            </div>

            <form onSubmit={crearOrden} className="space-y-4">
              <div>
                <label htmlFor="producto" className="block text-xs text-on-surface-variant mb-1.5">
                  Producto
                </label>
                <select
                  id="producto"
                  value={skuSeleccionado}
                  onChange={(e) => {
                    setSkuSeleccionado(e.target.value);
                    setCantidad(1);
                  }}
                  className="w-full bg-surface-container-low border border-outline rounded-lg px-3 py-2.5 text-sm focus:border-primary focus:outline-none"
                >
                  {productos.map((prod) => (
                    <option key={prod.id} value={prod.sku} className="bg-surface text-on-surface">
                      {prod.nombre} - ${prod.precio} (Stock: {prod.stock})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-on-surface-variant mb-1.5">Cantidad</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCantidad((prev) => Math.max(1, prev - 1))}
                    className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center font-bold hover:border-primary cursor-pointer"
                  >
                    −
                  </button>
                  <div className="flex-1 h-10 bg-surface-container-low border border-outline rounded-lg flex items-center justify-center font-mono text-sm font-semibold">
                    {cantidad}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCantidad((prev) => Math.min(stockDisponible, prev + 1))}
                    className="w-10 h-10 rounded-lg bg-surface-container-high border border-outline flex items-center justify-center font-bold hover:border-primary cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="bg-surface-container-low border border-outline rounded-lg p-3 flex justify-between items-center">
                <span className="text-xs text-on-surface-variant">Total Calculado:</span>
                <span className="font-mono text-lg font-bold text-secondary">
                  ${totalEstimado.toFixed(2)} USD
                </span>
              </div>

              <button
                type="submit"
                disabled={stockDisponible === 0 || procesando}
                className="w-full bg-primary hover:opacity-90 disabled:opacity-40 text-on-primary font-semibold py-2.5 rounded-lg text-sm flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <span className="material-symbols-outlined text-base">bolt</span>
                {procesando ? "Procesando..." : "Generar Orden"}
              </button>
              {stockDisponible === 0 && (
                <button
                  type="button"
                  onClick={reabastecerStock}
                  disabled={procesando}
                  className="w-full bg-secondary/15 hover:bg-secondary/25 border border-secondary/40 text-secondary font-semibold py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <span className="material-symbols-outlined text-sm">add_box</span>
                  {procesando ? "Reabasteciendo..." : "Reabastecer +10 unidades"}
                </button>
              )}
            </form>
          </aside>
        </div>
      </main>
    </div>
  );
}