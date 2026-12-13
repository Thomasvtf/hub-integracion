import crypto from "crypto";

const SECRET = process.env.SESSION_SECRET || "clave-dev-cambiar-en-produccion";

export type SesionUsuario = {
  id: number;
  email: string;
  rol: string;
};

export function crearTokenSesion(datos: SesionUsuario) {
  const payload = Buffer.from(JSON.stringify(datos)).toString("base64url");
  const firma = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${firma}`;
}

export function verificarTokenSesion(token?: string): SesionUsuario | null {
  if (!token) return null;
  const [payload, firma] = token.split(".");
  if (!payload || !firma) return null;

  const firmaEsperada = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");

  if (firma !== firmaEsperada) return null;
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}