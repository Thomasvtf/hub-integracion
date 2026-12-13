import assert from "node:assert/strict";

const BASE_URL = "http://localhost:3000";

async function ejecutarPruebas() {
  console.log("🧪 Iniciando pruebas de autenticación...\n");

  // 1. Rutas privadas sin sesión deben devolver 401
  const rutasPrivadas = ["/api/ordenes", "/api/productos", "/api/servicios"];
  for (const ruta of rutasPrivadas) {
    const res = await fetch(`${BASE_URL}${ruta}`);
    assert.equal(res.status, 401, `${ruta} debería devolver 401 sin sesión`);
    console.log(`✅ GET ${ruta} sin cookie -> 401`);
  }

  // 2. Login con contraseña incorrecta debe fallar con 401
  const resFail = await fetch(`${BASE_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "operador@hub.com", password: "mal" }),
  });
  assert.equal(resFail.status, 401, "Login inválido debería devolver 401");
  console.log("✅ POST /api/login con clave incorrecta -> 401");

  // 3. Login válido y captura de la cookie hub_session
  const resLogin = await fetch(`${BASE_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "operador@hub.com", password: "123" }),
  });
  assert.equal(resLogin.status, 200, "Login válido debería devolver 200");

  const setCookie = resLogin.headers.get("set-cookie") ?? "";
  assert.ok(setCookie.includes("hub_session="), "Debe emitirse la cookie hub_session");
  const cookieHeader = setCookie.split(";")[0];
  console.log("✅ POST /api/login válido -> 200 y cookie hub_session emitida");

  // 4. Acceso autorizado a rutas de lectura con la cookie
  const resOrdenes = await fetch(`${BASE_URL}/api/ordenes`, {
    headers: { Cookie: cookieHeader },
  });
  assert.equal(resOrdenes.status, 200, "GET /api/ordenes con cookie debería devolver 200");
  console.log("✅ GET /api/ordenes con cookie -> 200");

  // 5. Cierre de sesión
  const resLogout = await fetch(`${BASE_URL}/api/logout`, {
    method: "POST",
    headers: { Cookie: cookieHeader },
  });
  assert.equal(resLogout.status, 200, "POST /api/logout debería devolver 200");
  console.log("✅ POST /api/logout -> 200");

  console.log("\n🎉 Todas las pruebas de autenticación pasaron.");
}

ejecutarPruebas().catch((err) => {
  console.error("\n❌ Error en las pruebas:", err.message);
  process.exit(1);
});