import { beforeEach, describe, expect, it } from "vitest";

import {
  borrarLocal,
  escribirLocal,
  leerLocal,
  listarLocal,
  purgarLocal,
  SCHEMA_VERSION,
} from "@/lib/local/db";
import {
  cerrarIntento,
  iniciarIntento,
  marcarIntento,
  obtenerIntento,
} from "@/lib/local/intento";
import {
  borrarBorrador,
  contarPendientes,
  guardarBorrador,
  listarBorradores,
  marcarBorrador,
  obtenerBorrador,
} from "@/lib/local/borradores";

describe("Almacenamiento local estructurado", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("guarda y recupera datos con sello de empresa y versión", async () => {
    await escribirLocal("k1", "empresa-a", "consulta", { total: "12.50" });
    const entrada = await leerLocal<{ total: string }>("k1", "empresa-a");
    expect(entrada?.data.total).toBe("12.50");
    expect(entrada?.empresaId).toBe("empresa-a");
    expect(entrada?.schemaVersion).toBe(SCHEMA_VERSION);
    expect(entrada?.dominio).toBe("consulta");
  });

  it("descarta datos de OTRA empresa (sin fuga entre inquilinos)", async () => {
    await escribirLocal("k1", "empresa-a", "consulta", { total: "99" });
    expect(await leerLocal("k1", "empresa-b")).toBeNull();
    // Y la entrada inválida se elimina para no volver a leerse.
    expect(localStorage.getItem("gestorpos:local:k1")).toBeNull();
  });

  it("descarta registros corruptos o de otra versión del esquema", async () => {
    localStorage.setItem(
      "gestorpos:local:roto",
      JSON.stringify({ key: "roto", empresaId: "empresa-a", dominio: "x", data: 1, fetchedAt: 1, schemaVersion: -1 }),
    );
    expect(await leerLocal("roto", "empresa-a")).toBeNull();
    localStorage.setItem("gestorpos:local:json", "{no-es-json");
    expect(await leerLocal("json", "empresa-a")).toBeNull();
  });

  it("purga entradas de otras empresas y las caducadas", async () => {
    await escribirLocal("a", "empresa-a", "consulta", 1);
    await escribirLocal("b", "empresa-b", "consulta", 2);
    await escribirLocal("c", "empresa-a", "consulta", 3);
    const borradas = await purgarLocal("empresa-a", -1); // -1 fuerza caducidad de todas
    expect(borradas).toBe(3); // empresa-b + las dos antiguas por maxAge=0
    expect(await listarLocal("consulta", "empresa-a")).toEqual([]);
  });

  it("borra una entrada concreta", async () => {
    await escribirLocal("k", "empresa-a", "consulta", 1);
    await borrarLocal("k");
    expect(await leerLocal("k", "empresa-a")).toBeNull();
  });
});

describe("Intento de venta (idempotencia)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("REUTILIZA la requestId cuando el intento quedó sin confirmar", async () => {
    const primero = await iniciarIntento("empresa-a");
    await marcarIntento({ estado: "enviando" }, "empresa-a");
    await marcarIntento({ estado: "desconocido" }, "empresa-a");
    const reintento = await iniciarIntento("empresa-a");
    expect(reintento.requestId).toBe(primero.requestId);
    expect((await obtenerIntento("empresa-a"))?.estado).toBe("desconocido");
  });

  it("abre una requestId NUEVA tras una venta confirmada", async () => {
    const primero = await iniciarIntento("empresa-a");
    await marcarIntento({ estado: "confirmado", numeroFactura: 104 }, "empresa-a");
    await cerrarIntento();
    const segundo = await iniciarIntento("empresa-a");
    expect(segundo.requestId).not.toBe(primero.requestId);
    expect(segundo.estado).toBe("borrador");
  });

  it("aisla los intentos por empresa", async () => {
    const a = await iniciarIntento("empresa-a");
    const b = await iniciarIntento("empresa-b");
    expect(a.requestId).not.toBe(b.requestId);
  });
});

describe("Outbox de borradores (nunca reenvía ventas)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persiste un borrador y lo recupera tras 'recargar'", async () => {
    await guardarBorrador("form-producto", "producto", { nombre: "Café", precio: "2.50" }, "empresa-a");
    const recuperado = await obtenerBorrador("form-producto", "empresa-a");
    expect(recuperado?.datos["nombre"]).toBe("Café");
    expect(recuperado?.estado).toBe("pendiente");
    expect(await contarPendientes("empresa-a")).toBe(1);
  });

  it("marca el estado y permite cerrar el borrador", async () => {
    await guardarBorrador("f1", "conteo", { conteo: "30" }, "empresa-a");
    await marcarBorrador("f1", { estado: "confirmado" }, "empresa-a");
    expect((await obtenerBorrador("f1", "empresa-a"))?.estado).toBe("confirmado");
    expect(await contarPendientes("empresa-a")).toBe(0);
    await borrarBorrador("f1");
    expect(await listarBorradores("empresa-a")).toEqual([]);
  });
});
