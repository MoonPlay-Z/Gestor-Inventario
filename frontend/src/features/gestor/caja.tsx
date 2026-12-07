import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Info,
  Landmark,
  Plus,
  Printer,
  RefreshCw,
  Smartphone,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  API,
  type ApiError,
  type CajaPreview,
  type CajaStatus,
  type PagoPorMetodo,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setTasaActual, usd, usdSiempre } from "./money";
import { useMonedaExhibicion } from "./useMoneda";
import {
  METODOS_OFICIALES_POR_BUCKET,
  type BucketCaja,
} from "./caja-metodos";
import { Empty, Heading, Stat } from "./ui";

function dec(value: unknown, fallback = 0): Decimal {
  if (value === undefined || value === null || value === "") {
    return new Decimal(fallback);
  }
  try {
    const d = new Decimal(String(value).trim());
    return d.isFinite() ? d : new Decimal(fallback);
  } catch {
    return new Decimal(fallback);
  }
}

function fmtVES(value: Decimal.Value): string {
  const d = dec(value);
  const abs = d.abs();
  const [intPart, decPart] = abs.toFixed(2).split(".");
  const grouped = (intPart ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = d.isNegative() ? "-" : "";
  return `${sign}Bs. ${grouped},${decPart ?? "00"}`;
}

function fmtUSD(value: Decimal.Value): string {
  const d = dec(value);
  const sign = d.isNegative() ? "-" : "";
  return `${sign}${usdSiempre(d.abs().toFixed(2))}`;
}

function clampNonNegative(d: Decimal): Decimal {
  return d.lt(0) ? new Decimal(0) : d;
}

type BankKey = "pagoMovil" | "punto" | "transferencia";

interface BankDraft {
  lotes: string;
  verificadoVES: string;
  editado: boolean;
}

interface CashDraft {
  vueltosUSD: string;
  retirosUSD: string;
  contadoUSD: string;
  contadoUSDEditado: boolean;
  vueltosVES: string;
  gastosVES: string;
  contadoVES: string;
  contadoVESEditado: boolean;
}

const INITIAL_BANK: Record<BankKey, BankDraft> = {
  pagoMovil: { lotes: "0", verificadoVES: "0", editado: false },
  punto: { lotes: "0", verificadoVES: "0", editado: false },
  transferencia: { lotes: "0", verificadoVES: "0", editado: false },
};

const INITIAL_CASH: CashDraft = {
  vueltosUSD: "0",
  retirosUSD: "0",
  contadoUSD: "0.00",
  contadoUSDEditado: false,
  vueltosVES: "0",
  gastosVES: "0",
  contadoVES: "0.00",
  contadoVESEditado: false,
};

interface ActaCierreData {
  caja: CajaStatus;
  arqueo: Record<string, any> | null;
  tasaCambio: number;
}

function parseArqueoDetalle(raw?: string | null): Record<string, any> | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, any>;
  } catch {
    return null;
  }
}

function fmtOriginal(value: Decimal.Value, moneda: string): string {
  return moneda === "VES" ? fmtVES(value) : fmtUSD(value);
}

/**
 * Desglose por método de pago. Usa `porMetodo` del backend (ya agrupado por
 * método y moneda con la tasa correcta) en lugar de reconstruir los totales.
 */
function TablaMetodosPago({
  pagos,
  compacto = false,
}: {
  pagos: PagoPorMetodo[];
  compacto?: boolean;
}) {
  if (!pagos.length) {
    return (
      <div className="caja-metodos-vacio">
        No hay cobros registrados en este turno.
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table caja-metodos-tabla">
        <thead>
          <tr>
            <th>Método de pago</th>
            <th>Moneda</th>
            <th>Cobros</th>
            <th>Monto original</th>
            <th>Equivalente USD</th>
            {!compacto ? <th>Referencias</th> : null}
          </tr>
        </thead>
        <tbody>
          {pagos.map((pago) => {
            const referenciasCompletas =
              !pago.requiereReferencia || pago.conReferencia >= pago.cantidad;
            return (
              <tr key={`${pago.metodo}-${pago.moneda}`}>
                <td>
                  <strong>{pago.label}</strong>
                  <div className="text-muted-foreground text-[11px] mt-1">
                    {pago.metodo}
                    {pago.esFinanciamiento ? " · Genera CxC" : ""}
                  </div>
                </td>
                <td>{pago.moneda}</td>
                <td>{pago.cantidad}</td>
                <td>{fmtOriginal(pago.totalOriginal, pago.moneda)}</td>
                <td>
                  <strong>{fmtUSD(pago.totalUSD)}</strong>
                </td>
                {!compacto ? (
                  <td>
                    {pago.requiereReferencia ? (
                      <span
                        className={`badge ${referenciasCompletas ? "" : "warning"}`}
                      >
                        <span className="badge-dot" />
                        {pago.conReferencia}/{pago.cantidad}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">N/A</span>
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CashPage() {
  const { user, empresa } = useAuth();
  const monedaExhibicion = useMonedaExhibicion();
  const [tab, setTab] = useState("Mi caja");
  const [abrirOpen, setAbrirOpen] = useState(false);
  const [cerrarOpen, setCerrarOpen] = useState(false);
  const [actaData, setActaData] = useState<ActaCierreData | null>(null);

  // Estado de Apertura
  const [montoInicialUSD, setMontoInicialUSD] = useState("0");
  const [montoInicialVES, setMontoInicialVES] = useState("0");
  const [observacionesAbrir, setObservacionesAbrir] = useState("");

  // Estado de Cuadre / Cierre
  const [bankDraft, setBankDraft] = useState<Record<BankKey, BankDraft>>(INITIAL_BANK);
  const [cashDraft, setCashDraft] = useState<CashDraft>(INITIAL_CASH);
  const [observacionesCierre, setObservacionesCierre] = useState("");
  const [hydratedCajaId, setHydratedCajaId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const { data: status, isLoading, error: statusError } = useQuery({
    queryKey: ["caja", "status"],
    queryFn: () => API.getCajaStatus(),
  });
  const { data: historial } = useQuery({
    queryKey: ["caja", "historial"],
    queryFn: () => API.getCajaHistorial({ page: "1", limit: "10" }),
  });
  const { data: tasaEstado } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
    enabled: abrirOpen || cerrarOpen,
  });

  const abierta = (status?.status ?? status?.estado) === "OPEN";

  const { data: preview, isFetching: previewLoading } = useQuery({
    queryKey: ["caja", "preview"],
    queryFn: () => API.getCajaPreview(),
    enabled: abierta && (tab === "Movimientos" || cerrarOpen),
  });

  const cierres = historial?.data ?? [];
  const pagosPorMetodo: PagoPorMetodo[] = preview?.porMetodo ?? [];
  const transaccionesTurno = Number(preview?.["totalTransacciones"] ?? 0);
  const pestañas = [
    { id: "Mi caja", etiqueta: "Mi caja", dato: abierta ? "Abierta" : "Cerrada" },
    { id: "Movimientos", etiqueta: "Movimientos", dato: String(transaccionesTurno) },
    { id: "Cierres", etiqueta: "Cierres", dato: String(cierres.length) },
  ] as const;
  const guiaPestaña =
    tab === "Mi caja"
      ? "Fondo inicial, ingresos del turno y las acciones para abrirlo o cerrarlo."
      : tab === "Movimientos"
        ? "Cobros del turno agrupados por método y moneda, normalizados con la tasa vigente."
        : "Historial de turnos cerrados. Puedes consultar e imprimir el acta de cada cierre.";

  const refrescar = async () => {
    await queryClient.invalidateQueries({ queryKey: ["caja"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["facturas"] });
  };

  // Hidratar borrador del Cuadre al abrir o recibir preview del turno activo
  const previewCajaId = (preview?.["caja"] as Record<string, any> | undefined)?.["id"]
    ? String((preview?.["caja"] as Record<string, any>)["id"])
    : status?.id ?? null;

  useEffect(() => {
    if (!cerrarOpen) {
      setHydratedCajaId(null);
      return;
    }
    if (!preview || !previewCajaId || hydratedCajaId === previewCajaId) return;

    const desgloseVES = (preview["desgloseVES"] ?? {}) as Record<string, unknown>;
    const fondoUSD = dec(preview["montoInicialUSD"] ?? status?.montoInicial ?? 0);
    const fondoVES = dec(preview["montoInicialVES"] ?? status?.montoInicialVES ?? 0);
    const efecRec = (preview["efectivoRecibido"] ?? {}) as Record<string, unknown>;
    const efecUSD = dec(efecRec["USD"] ?? preview["ingresosEfectivoUSD"] ?? 0);
    const efecVES = dec(efecRec["VES"] ?? desgloseVES["efectivo"] ?? 0);

    setBankDraft({
      pagoMovil: {
        lotes: "0",
        verificadoVES: dec(desgloseVES["pagoMovil"]).toFixed(2),
        editado: false,
      },
      punto: {
        lotes: "0",
        verificadoVES: dec(desgloseVES["punto"]).toFixed(2),
        editado: false,
      },
      transferencia: {
        lotes: "0",
        verificadoVES: dec(desgloseVES["transferencia"]).toFixed(2),
        editado: false,
      },
    });
    setCashDraft({
      vueltosUSD: "0",
      retirosUSD: "0",
      contadoUSD: fondoUSD.add(efecUSD).toFixed(2),
      contadoUSDEditado: false,
      vueltosVES: "0",
      gastosVES: "0",
      contadoVES: fondoVES.add(efecVES).toFixed(2),
      contadoVESEditado: false,
    });
    setObservacionesCierre("");
    setHydratedCajaId(previewCajaId);
  }, [cerrarOpen, preview, previewCajaId, hydratedCajaId, status]);

  const tasaActual = useMemo(() => {
    const t = Number(preview?.["tasaCambio"] ?? tasaEstado?.tasa ?? 0);
    return Number.isFinite(t) && t > 0 ? t : 0;
  }, [preview, tasaEstado]);

  // Sincroniza la tasa vigente con el formateador central (conversión BS = × tasa).
  useEffect(() => {
    setTasaActual(tasaActual > 0 ? tasaActual : null);
  }, [tasaActual]);

  // Cálculos de Apertura
  const aperturaCalc = useMemo(() => {
    const usdVal = clampNonNegative(dec(montoInicialUSD));
    const vesVal = clampNonNegative(dec(montoInicialVES));
    const vesEnUsd = tasaActual > 0 ? vesVal.div(tasaActual) : new Decimal(0);
    const totalUsd = usdVal.add(vesEnUsd);
    return { usdVal, vesVal, vesEnUsd, totalUsd };
  }, [montoInicialUSD, montoInicialVES, tasaActual]);

  // Cálculos en vivo del Cuadre de Caja
  const cuadreCalc = useMemo(() => {
    const desgloseUSD = (preview?.["desglose"] ?? {}) as Record<string, unknown>;
    const desgloseVES = (preview?.["desgloseVES"] ?? {}) as Record<string, unknown>;
    const efecRec = (preview?.["efectivoRecibido"] ?? {}) as Record<string, unknown>;
    const verificados = (preview?.["verificados"] ?? {}) as Record<string, unknown>;
    const cajaObj = (preview?.["caja"] ?? {}) as Record<string, any>;

    const fondoUSD = dec(preview?.["montoInicialUSD"] ?? status?.montoInicial ?? 0);
    const fondoVES = dec(preview?.["montoInicialVES"] ?? status?.montoInicialVES ?? 0);
    const efecUSD = dec(efecRec["USD"] ?? preview?.["ingresosEfectivoUSD"] ?? status?.ingresosEfectivo ?? 0);
    const efecVES = dec(efecRec["VES"] ?? desgloseVES["efectivo"] ?? status?.ingresosEfectivoVES ?? 0);

    const vueltosUSD = clampNonNegative(dec(cashDraft.vueltosUSD));
    const retirosUSD = clampNonNegative(dec(cashDraft.retirosUSD));
    const esperadoUSD = clampNonNegative(fondoUSD.add(efecUSD).sub(vueltosUSD).sub(retirosUSD));
    const contadoUSD = clampNonNegative(dec(cashDraft.contadoUSD));
    const diffUSD = contadoUSD.sub(esperadoUSD);

    const vueltosVES = clampNonNegative(dec(cashDraft.vueltosVES));
    const gastosVES = clampNonNegative(dec(cashDraft.gastosVES));
    const esperadoVES = clampNonNegative(fondoVES.add(efecVES).sub(vueltosVES).sub(gastosVES));
    const contadoVES = clampNonNegative(dec(cashDraft.contadoVES));
    const diffVES = contadoVES.sub(esperadoVES);

    const bankMetric = (key: BankKey) => {
      const sisVES = dec(desgloseVES[key]);
      const sisUSD = dec(desgloseUSD[key]);
      const verifVES = clampNonNegative(dec(bankDraft[key].verificadoVES));
      const diff = verifVES.sub(sisVES);
      const exacto = diff.abs().lte(0.01);
      return { sisVES, sisUSD, verifVES, diff, exacto, lotes: Number(bankDraft[key].lotes) || 0 };
    };

    const pagoMovil = bankMetric("pagoMovil");
    const punto = bankMetric("punto");
    const transferencia = bankMetric("transferencia");

    const usdExacto = diffUSD.abs().lte(0.01);
    const vesExacto = diffVES.abs().lte(0.5);

    const montoFinalCalculado = contadoUSD.add(
      tasaActual > 0 ? contadoVES.div(tasaActual) : new Decimal(0),
    );

    return {
      cajaId: String(cajaObj["id"] ?? status?.id ?? ""),
      fechaApertura: String(cajaObj["fechaApertura"] ?? status?.fechaApertura ?? ""),
      cajero: String(
        cajaObj["usuario"]?.["nombre"] ??
          cajaObj["usuario"]?.["username"] ??
          user?.nombre ??
          user?.username ??
          "—",
      ),
      totalTransacciones: Number(preview?.["totalTransacciones"] ?? 0),
      totalConReferencia: Number(verificados["totalConReferencia"] ?? 0),
      fondoUSD,
      fondoVES,
      efecUSD,
      efecVES,
      vueltosUSD,
      retirosUSD,
      esperadoUSD,
      contadoUSD,
      diffUSD,
      usdExacto,
      vueltosVES,
      gastosVES,
      esperadoVES,
      contadoVES,
      diffVES,
      vesExacto,
      pagoMovil,
      punto,
      transferencia,
      montoFinalCalculado,
    };
  }, [preview, status, cashDraft, bankDraft, tasaActual, user]);

  const abrirModalApertura = () => {
    setError(null);
    setMontoInicialUSD("0");
    setMontoInicialVES("0");
    setObservacionesAbrir("");
    setAbrirOpen(true);
  };

  const abrirModalCierre = () => {
    setError(null);
    setHydratedCajaId(null);
    setCerrarOpen(true);
  };

  const abrir = async () => {
    const usdNum = dec(montoInicialUSD, -1);
    const vesNum = dec(montoInicialVES, -1);
    if (!usdNum.isFinite() || usdNum.lt(0)) {
      setError("El monto inicial en USD debe ser mayor o igual a 0.");
      return;
    }
    if (!vesNum.isFinite() || vesNum.lt(0)) {
      setError("El monto inicial en Bs. (VES) debe ser mayor o igual a 0.");
      return;
    }

    setSending(true);
    setError(null);
    try {
      await API.abrirCaja({
        montoInicialUSD: usdNum.toFixed(2),
        montoInicialVES: vesNum.toFixed(2),
        ...(observacionesAbrir.trim() ? { observaciones: observacionesAbrir.trim() } : {}),
      });
      await refrescar();
      setAbrirOpen(false);
      setObservacionesAbrir("");
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "CAJA_YA_ABIERTA") {
        await refrescar();
        setAbrirOpen(false);
      }
      setError(apiErr.message || "No se pudo abrir la caja.");
    } finally {
      setSending(false);
    }
  };

  const cerrar = async () => {
    setSending(true);
    setError(null);
    const arqueoPayload = {
      tasaCambio: tasaActual,
      // Desglose fino por método de pago, tal como lo devolvió el backend.
      // Queda congelado en el acta para auditoría.
      metodosPago: pagosPorMetodo.map((p) => ({
        metodo: p.metodo,
        metodoNormalizado: p.metodoNormalizado,
        label: p.label,
        moneda: p.moneda,
        totalUSD: p.totalUSD,
        totalVES: p.totalVES,
        totalOriginal: p.totalOriginal,
        cantidad: p.cantidad,
        conReferencia: p.conReferencia,
        requiereReferencia: p.requiereReferencia,
        esFinanciamiento: p.esFinanciamiento,
        esEfectivo: p.esEfectivo,
      })),
      bancos: {
        pagoMovil: {
          sistemaVES: cuadreCalc.pagoMovil.sisVES.toFixed(2),
          sistemaUSD: cuadreCalc.pagoMovil.sisUSD.toFixed(2),
          lotes: cuadreCalc.pagoMovil.lotes,
          verificadoVES: cuadreCalc.pagoMovil.verifVES.toFixed(2),
          diferenciaVES: cuadreCalc.pagoMovil.diff.toFixed(2),
        },
        punto: {
          sistemaVES: cuadreCalc.punto.sisVES.toFixed(2),
          sistemaUSD: cuadreCalc.punto.sisUSD.toFixed(2),
          lotes: cuadreCalc.punto.lotes,
          verificadoVES: cuadreCalc.punto.verifVES.toFixed(2),
          diferenciaVES: cuadreCalc.punto.diff.toFixed(2),
        },
        transferencia: {
          sistemaVES: cuadreCalc.transferencia.sisVES.toFixed(2),
          sistemaUSD: cuadreCalc.transferencia.sisUSD.toFixed(2),
          comprobantes: cuadreCalc.transferencia.lotes,
          verificadoVES: cuadreCalc.transferencia.verifVES.toFixed(2),
          diferenciaVES: cuadreCalc.transferencia.diff.toFixed(2),
        },
      },
      arqueo: {
        usd: {
          fondoInicial: cuadreCalc.fondoUSD.toFixed(2),
          ingresosEfectivo: cuadreCalc.efecUSD.toFixed(2),
          vueltos: cuadreCalc.vueltosUSD.toFixed(2),
          retiros: cuadreCalc.retirosUSD.toFixed(2),
          esperado: cuadreCalc.esperadoUSD.toFixed(2),
          contado: cuadreCalc.contadoUSD.toFixed(2),
          diferencia: cuadreCalc.diffUSD.toFixed(2),
        },
        ves: {
          fondoInicial: cuadreCalc.fondoVES.toFixed(2),
          ingresosEfectivo: cuadreCalc.efecVES.toFixed(2),
          vueltos: cuadreCalc.vueltosVES.toFixed(2),
          gastos: cuadreCalc.gastosVES.toFixed(2),
          esperado: cuadreCalc.esperadoVES.toFixed(2),
          contado: cuadreCalc.contadoVES.toFixed(2),
          diferencia: cuadreCalc.diffVES.toFixed(2),
        },
      },
    };

    try {
      const cerrada = await API.cerrarCaja({
        montoFinal: cuadreCalc.montoFinalCalculado.toFixed(2),
        ...(observacionesCierre.trim() ? { observaciones: observacionesCierre.trim() } : {}),
        arqueoDetalle: arqueoPayload,
      });
      await refrescar();
      setCerrarOpen(false);
      setObservacionesCierre("");
      setActaData({
        caja: cerrada,
        arqueo: arqueoPayload,
        tasaCambio: tasaActual,
      });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo cerrar la caja.");
    } finally {
      setSending(false);
    }
  };

  const updateCashAdjust = (patch: Partial<CashDraft>) => {
    setCashDraft((prev) => {
      const next = { ...prev, ...patch };
      if (!next.contadoUSDEditado && (patch.vueltosUSD !== undefined || patch.retirosUSD !== undefined)) {
        const expUsd = clampNonNegative(
          cuadreCalc.fondoUSD
            .add(cuadreCalc.efecUSD)
            .sub(clampNonNegative(dec(next.vueltosUSD)))
            .sub(clampNonNegative(dec(next.retirosUSD))),
        );
        next.contadoUSD = expUsd.toFixed(2);
      }
      if (!next.contadoVESEditado && (patch.vueltosVES !== undefined || patch.gastosVES !== undefined)) {
        const expVes = clampNonNegative(
          cuadreCalc.fondoVES
            .add(cuadreCalc.efecVES)
            .sub(clampNonNegative(dec(next.vueltosVES)))
            .sub(clampNonNegative(dec(next.gastosVES))),
        );
        next.contadoVES = expVes.toFixed(2);
      }
      return next;
    });
  };

  const metodosDelBucket = (bucket: BucketCaja) =>
    METODOS_OFICIALES_POR_BUCKET[bucket].map((m) => m.label).join(" · ");

  const bankCards: Array<{
    key: BankKey;
    title: string;
    subtitle: string;
    countLabel: string;
    icon: typeof Smartphone;
    metric: ReturnType<typeof Object> & {
      sisVES: Decimal;
      sisUSD: Decimal;
      verifVES: Decimal;
      diff: Decimal;
      exacto: boolean;
      lotes: number;
    };
  }> = [
    {
      key: "pagoMovil",
      title: "Pago Móvil P2P / C2P",
      subtitle: metodosDelBucket("pagoMovil"),
      countLabel: "Lotes / Recibos recibidos:",
      icon: Smartphone,
      metric: cuadreCalc.pagoMovil,
    },
    {
      key: "punto",
      title: "Punto de Venta (Tarjeta)",
      subtitle: metodosDelBucket("punto"),
      countLabel: "Cierres de Lote POS:",
      icon: CreditCard,
      metric: cuadreCalc.punto,
    },
    {
      key: "transferencia",
      title: "Transferencias / Digital",
      subtitle: metodosDelBucket("transferencia"),
      countLabel: "Comprobantes Bancarios:",
      icon: Landmark,
      metric: cuadreCalc.transferencia,
    },
  ];

  return (
    <div className="modulo-caja">
      <Heading title="Caja" description="Controla la apertura, conciliación bancaria y cierre de turno.">
        <Button type="button" variant="outline" onClick={() => void refrescar()} disabled={isLoading}>
          <RefreshCw size={15} />
          Actualizar
        </Button>
        {abierta ? (
          <Button type="button" variant="destructive" onClick={abrirModalCierre}>
            Cerrar turno y cuadrar
          </Button>
        ) : null}
        <Button type="button" onClick={abrirModalApertura} disabled={abierta}>
          <Plus />
          Abrir caja
        </Button>
      </Heading>

      {statusError ? (
        <div className="panel settings-content">
          <Empty
            title="No se pudo consultar la caja"
            description={(statusError as ApiError).message}
            icon={Landmark}
          />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label="Estado de caja"
              value={isLoading ? "Consultando…" : abierta ? "Abierta" : "Cerrada"}
              icon={Landmark}
              tone={abierta ? "neutral" : "warning"}
              foot={abierta ? "Turno en curso" : "Sin turno abierto"}
            />
            <Stat
              label="Efectivo USD"
              value={usd(String(status?.ingresosEfectivo ?? "0"))}
              icon={Wallet}
              foot="Normalizado en USD"
            />
            <Stat
              label="Efectivo VES"
              value={fmtVES(status?.ingresosEfectivoVES ?? "0")}
              icon={Wallet}
              tone="info"
              foot="Monto original en bolívares"
            />
            <Stat
              label="Banco"
              value={usd(String(status?.ingresosBanco ?? "0"))}
              icon={Landmark}
              tone="warning"
              foot="Pagos bancarios del turno"
            />
          </div>

          <section className="panel">
            <div className="tabs-row" role="tablist" aria-label="Secciones de caja">
              {pestañas.map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  variant="ghost"
                  className={tab === t.id ? "active" : ""}
                  onClick={() => setTab(t.id)}
                >
                  {t.etiqueta}
                  <span className="caja-tab-dato">{t.dato}</span>
                </Button>
              ))}
            </div>
            <p className="caja-tab-guia" role="note">
              <Info size={14} className="shrink-0" />
              {guiaPestaña}
            </p>

            {tab === "Mi caja" ? (
              isLoading ? (
                <div className="panel-header">
                  <p className="text-muted-foreground">Consultando tu turno…</p>
                </div>
              ) : !abierta ? (
                <Empty
                  title="No hay un turno abierto"
                  description="Abre la caja con tu fondo inicial en USD y Bs. para poder facturar y registrar cobros."
                  icon={Landmark}
                >
                  <Button type="button" onClick={abrirModalApertura}>
                    Abrir caja
                    <ArrowRight />
                  </Button>
                </Empty>
              ) : (
                <div className="settings-content">
                  <div className="detail-values">
                    <div>
                      <span>Estado</span>
                      <span className="badge neutral">
                        <span className="badge-dot" />
                        Abierta
                      </span>
                    </div>
                    <div>
                      <span>Fecha de apertura</span>
                      <strong>
                        {status?.fechaApertura
                          ? new Date(status.fechaApertura).toLocaleString("es-VE")
                          : "—"}
                      </strong>
                    </div>
                    <div>
                      <span>Monto inicial USD</span>
                      <strong>{usd(String(status?.montoInicialUSD ?? status?.montoInicial ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Monto inicial VES</span>
                      <strong>{fmtVES(status?.montoInicialVES ?? "0")}</strong>
                    </div>
                    <div>
                      <span>Efectivo USD</span>
                      <strong>{usd(String(status?.ingresosEfectivo ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Efectivo VES</span>
                      <strong>{fmtVES(status?.ingresosEfectivoVES ?? "0")}</strong>
                    </div>
                    <div>
                      <span>Banco USD</span>
                      <strong>{usd(String(status?.ingresosBanco ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Banco VES</span>
                      <strong>{fmtVES(status?.ingresosBancoVES ?? "0")}</strong>
                    </div>
                  </div>
                  <div className="form-actions">
                    <Button type="button" variant="destructive" onClick={abrirModalCierre}>
                      Cerrar caja y cuadrar turno
                    </Button>
                  </div>
                </div>
              )
            ) : null}

            {tab === "Movimientos" ? (
              !abierta ? (
                <Empty
                  title="Sin turno abierto"
                  description="Abre la caja para consultar el desglose de cobros."
                  icon={Wallet}
                />
              ) : (
                <div className="settings-content">
                  <div className="detail-values">
                    <div>
                      <span>Efectivo</span>
                      <strong>{usd(String(preview?.["desglose"]?.["efectivo"] ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Pago móvil</span>
                      <strong>{usd(String(preview?.["desglose"]?.["pagoMovil"] ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Punto de venta</span>
                      <strong>{usd(String(preview?.["desglose"]?.["punto"] ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Transferencias</span>
                      <strong>{usd(String(preview?.["desglose"]?.["transferencia"] ?? "0"))}</strong>
                    </div>
                    <div>
                      <span>Total de transacciones</span>
                      <strong>{String(preview?.["totalTransacciones"] ?? 0)}</strong>
                    </div>
                    <div>
                      <span>Total ingresos</span>
                      <strong>{usd(String(preview?.["totalIngresosUSD"] ?? "0"))}</strong>
                    </div>
                  </div>

                  <div className="caja-section caja-metodos-section">
                    <div className="caja-section-head">
                      <h3>Desglose por método de pago</h3>
                      <p>
                        Cobros del turno agrupados por método y moneda, normalizados con la tasa
                        vigente. Los métodos que exigen referencia muestran cuántas están registradas.
                      </p>
                    </div>
                    <TablaMetodosPago pagos={pagosPorMetodo} />
                  </div>
                </div>
              )
            ) : null}

            {tab === "Cierres" ? (
              cierres.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Apertura</th>
                        <th>Cierre</th>
                        <th>Monto inicial</th>
                        <th>Monto final</th>
                        <th>Estado</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {cierres.map((c) => (
                        <tr key={c.id}>
                          <td>
                            {c.fechaApertura
                              ? new Date(c.fechaApertura).toLocaleString("es-VE")
                              : "—"}
                          </td>
                          <td>
                            {c.fechaCierre
                              ? new Date(c.fechaCierre).toLocaleString("es-VE")
                              : "—"}
                          </td>
                          <td>{usd(String(c.montoInicial ?? "0"))}</td>
                          <td>{usd(String(c.montoFinal ?? "0"))}</td>
                          <td>
                            <span className={`badge ${c.estado === "OPEN" ? "warning" : "neutral"}`}>
                              <span className="badge-dot" />
                              {c.estado === "OPEN" ? "Abierta" : "Cerrada"}
                            </span>
                          </td>
                          <td className="text-right">
                            {c.estado !== "OPEN" ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={`Ver acta del cierre del ${c.fechaCierre ? new Date(c.fechaCierre).toLocaleDateString("es-VE") : "turno"}`}
                                onClick={() =>
                                  setActaData({
                                    caja: c,
                                    arqueo: parseArqueoDetalle(c.arqueoDetalle),
                                    tasaCambio: Number(parseArqueoDetalle(c.arqueoDetalle)?.["tasaCambio"] ?? 0),
                                  })
                                }
                              >
                                <Printer size={14} />
                                Ver acta
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="Sin cierres registrados"
                  description="Los cierres de turno aparecerán aquí."
                  icon={Landmark}
                />
              )
            ) : null}
          </section>
        </>
      )}

      {error && !abrirOpen && !cerrarOpen ? (
        <div className="notice mt-4" role="alert">
          <Info size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Modal 1: Apertura de Turno de Caja */}
      <Dialog open={abrirOpen} onOpenChange={setAbrirOpen}>
        <DialogContent className="caja-open-modal">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Abrir Turno de Caja</DialogTitle>
              <span className="badge neutral">
                <span className="badge-dot" />
                Nuevo turno
              </span>
            </div>
            <DialogDescription>
              Declara el fondo inicial físico en gaveta por moneda antes de iniciar la facturación.
            </DialogDescription>
          </DialogHeader>

          <div className="caja-meta-bar">
            <div className="caja-meta-group">
              <span>
                Cajero: <strong>{user?.nombre || user?.username || "—"}</strong>
              </span>
              {empresa?.nombre ? (
                <span>
                  · Empresa: <strong>{empresa.nombre}</strong>
                </span>
              ) : null}
            </div>
            <div className="caja-meta-group">
              <span>
                Tasa vigente:{" "}
                <strong className="caja-meta-rate">
                  {tasaActual > 0 ? `${tasaActual.toFixed(2)} Bs./USD` : "Sin tasa"}
                </strong>
              </span>
            </div>
          </div>

          <div className="caja-cash-grid">
            <div className="caja-card caja-card--ok">
              <div className="caja-card-head">
                <div className="caja-card-title-wrap">
                  <span className="caja-card-icon caja-card-icon--solid-success">$</span>
                  <div>
                    <div className="caja-card-title">Fondo Inicial Dólares (USD)</div>
                    <div className="caja-card-sub">Billetes físicos en gaveta</div>
                  </div>
                </div>
              </div>

              <div>
                <div className="caja-field-label-row">
                  <label htmlFor="caja-inicial-usd">Monto inicial USD</label>
                </div>
                <div className="caja-money-field caja-money-field--ok">
                  <span className="caja-money-prefix">$</span>
                  <input
                    id="caja-inicial-usd"
                    type="number"
                    min="0"
                    step="0.01"
                    className="caja-money-input"
                    value={montoInicialUSD}
                    onChange={(e) => setMontoInicialUSD(e.target.value)}
                    placeholder="0.00"
                  />
                  <span className="caja-money-suffix">USD</span>
                </div>
              </div>

              <div className="caja-presets">
                {["0", "20", "50", "100"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="caja-preset-btn"
                    onClick={() => setMontoInicialUSD(preset)}
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="caja-card">
              <div className="caja-card-head">
                <div className="caja-card-title-wrap">
                  <span className="caja-card-icon caja-card-icon--solid-primary">Bs</span>
                  <div>
                    <div className="caja-card-title">Fondo Inicial Bolívares (VES)</div>
                    <div className="caja-card-sub">Papel moneda local para vueltos</div>
                  </div>
                </div>
              </div>

              <div>
                <div className="caja-field-label-row">
                  <label htmlFor="caja-inicial-ves">Monto inicial Bs</label>
                  {tasaActual > 0 ? (
                    <span className="text-muted-foreground">
                      ≈ {fmtUSD(aperturaCalc.vesEnUsd)}
                    </span>
                  ) : null}
                </div>
                <div className="caja-money-field">
                  <span className="caja-money-prefix">Bs.</span>
                  <input
                    id="caja-inicial-ves"
                    type="number"
                    min="0"
                    step="0.01"
                    className="caja-money-input"
                    value={montoInicialVES}
                    onChange={(e) => setMontoInicialVES(e.target.value)}
                    placeholder="0.00"
                  />
                  <span className="caja-money-suffix">VES</span>
                </div>
              </div>

              <div className="caja-presets">
                {["0", "500", "1000", "5000"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="caja-preset-btn"
                    onClick={() => setMontoInicialVES(preset)}
                  >
                    Bs {Number(preset).toLocaleString("es-VE")}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="caja-open-summary">
            <span>Fondo inicial consolidado (equivalente USD)</span>
            <strong>{fmtUSD(aperturaCalc.totalUsd)}</strong>
          </div>

          <div className="form-field">
            <label htmlFor="caja-abrir-obs">Observaciones de apertura (opcional)</label>
            <Input
              id="caja-abrir-obs"
              value={observacionesAbrir}
              onChange={(e) => setObservacionesAbrir(e.target.value)}
              placeholder="Ej. Fondo entregado en denominaciones pequeñas para cambio..."
            />
          </div>

          {error ? (
            <div className="notice" role="alert">
              <Info size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="caja-footer-bar">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Building2 size={14} />
              Al confirmar, la caja quedará habilitada para emitir ventas en el POS.
            </span>
            <div className="caja-footer-actions">
              <Button variant="outline" onClick={() => setAbrirOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => void abrir()} disabled={sending}>
                {sending ? "Abriendo…" : "Abrir caja"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Cerrar Turno — Cuadre de Caja */}
      <Dialog open={cerrarOpen} onOpenChange={setCerrarOpen}>
        <DialogContent className="caja-audit-modal">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>
                Cerrar Turno — Cuadre de Caja{" "}
                {cuadreCalc.cajaId ? `#${cuadreCalc.cajaId.slice(0, 4)}` : ""}
              </DialogTitle>
              <span className="badge warning">
                <span className="badge-dot" />
                En Auditoría
              </span>
            </div>
            <DialogDescription>
              Conciliación bancaria y arqueo físico independiente por moneda antes de cerrar el turno.
            </DialogDescription>
          </DialogHeader>

          <div className="caja-meta-bar">
            <div className="caja-meta-group">
              <span>
                Cajero: <strong>{cuadreCalc.cajero}</strong>
              </span>
              <span>
                · Apertura:{" "}
                <strong>
                  {cuadreCalc.fechaApertura
                    ? new Date(cuadreCalc.fechaApertura).toLocaleString("es-VE")
                    : "—"}
                </strong>
              </span>
            </div>
            <div className="caja-meta-group">
              <span>
                ✓ <strong>{cuadreCalc.totalTransacciones}</strong> transacciones
              </span>
              <span>
                · <strong>{cuadreCalc.totalConReferencia}</strong> con referencia
              </span>
              <span>
                · Tasa BCV:{" "}
                <strong className="caja-meta-rate">
                  {tasaActual > 0 ? `${tasaActual.toFixed(2)} Bs./USD` : "—"}
                </strong>
              </span>
            </div>
          </div>

          {previewLoading && !preview ? (
            <div className="p-6 text-sm text-muted-foreground">
              Cargando movimientos y totales del turno…
            </div>
          ) : (
            <>
              {/* Sección 1: Cobros Electrónicos y Bancarios Verificados */}
              <div className="caja-section">
                <div className="caja-section-head">
                  <h3>Cobros Electrónicos y Bancarios Verificados</h3>
                  <p>
                    Conciliación bancaria y lotes POS — verificación contra reportes y extractos
                    bancarios
                  </p>
                </div>

                <div className="caja-bank-grid">
                  {bankCards.map((card) => {
                    const Icon = card.icon;
                    const draft = bankDraft[card.key];
                    const ok = card.metric.exacto;
                    return (
                      <div
                        key={card.key}
                        className={`caja-card ${ok ? "caja-card--ok" : "caja-card--warn"}`}
                      >
                        <div className="caja-card-head">
                          <div className="caja-card-title-wrap">
                            <span className="caja-card-icon caja-card-icon--primary">
                              <Icon size={16} />
                            </span>
                            <div className="min-w-0">
                              <div className="caja-card-title">{card.title}</div>
                              <div className="caja-card-sub">{card.subtitle}</div>
                            </div>
                          </div>
                          <span className={`badge ${ok ? "" : "warning"}`}>
                            {ok ? "✓ Cuadrado" : "! Diferencia"}
                          </span>
                        </div>

                        <div className="caja-breakdown">
                          <div className="caja-breakdown-row">
                            <span>Registrado en Sistema:</span>
                            <strong>{fmtVES(card.metric.sisVES)}</strong>
                          </div>
                          <div className="caja-breakdown-row">
                            <label htmlFor={`caja-lotes-${card.key}`}>{card.countLabel}</label>
                            <input
                              id={`caja-lotes-${card.key}`}
                              type="number"
                              min="0"
                              step="1"
                              className="caja-inline-input"
                              value={draft.lotes}
                              onChange={(e) =>
                                setBankDraft((prev) => ({
                                  ...prev,
                                  [card.key]: { ...prev[card.key], lotes: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="caja-breakdown-row">
                            <span>Contravalor BCV:</span>
                            <strong>{fmtUSD(card.metric.sisUSD)}</strong>
                          </div>
                        </div>

                        <div>
                          <div className="caja-field-label-row">
                            <label htmlFor={`caja-verif-${card.key}`}>
                              Monto Verificado en Banco:
                            </label>
                            <span className={ok ? "caja-status-text--ok" : "caja-status-text--warn"}>
                              {ok ? "✓ Conciliado" : "! Revisar"}
                            </span>
                          </div>
                          <div
                            className={`caja-money-field ${
                              ok ? "caja-money-field--ok" : "caja-money-field--diff"
                            }`}
                          >
                            <span className="caja-money-prefix">Bs.</span>
                            <input
                              id={`caja-verif-${card.key}`}
                              type="number"
                              min="0"
                              step="0.01"
                              className="caja-money-input"
                              value={draft.verificadoVES}
                              onChange={(e) =>
                                setBankDraft((prev) => ({
                                  ...prev,
                                  [card.key]: {
                                    ...prev[card.key],
                                    verificadoVES: e.target.value,
                                    editado: true,
                                  },
                                }))
                              }
                            />
                            <span className="caja-money-suffix">VES</span>
                          </div>
                        </div>

                        <div className="caja-diff-row">
                          <span className="text-muted-foreground">Diferencia:</span>
                          <span className={ok ? "caja-status-text--ok" : "caja-status-text--diff"}>
                            {ok
                              ? `${fmtVES(0)} (Exacto)`
                              : `${card.metric.diff.gt(0) ? "+" : ""}${fmtVES(card.metric.diff)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sección 1b: Detalle por método de pago */}
              <div className="caja-section caja-metodos-section">
                <div className="caja-section-head">
                  <h3>Detalle por Método de Pago</h3>
                  <p>
                    Cobros reales del turno por método y moneda. Las cantidades en USD ya están
                    normalizadas con la tasa vigente; este detalle se congela en el acta de cierre.
                  </p>
                </div>
                <TablaMetodosPago pagos={pagosPorMetodo} compacto />
              </div>

              {/* Sección 2: Arqueo Físico en Gaveta por Moneda */}
              <div className="caja-section">
                <div className="caja-section-head">
                  <h3>Arqueo Físico en Gaveta por Moneda</h3>
                  <p>Regla contable: Arqueo estricto e independiente sin compensación cruzada</p>
                </div>

                <div className="caja-cash-grid">
                  {/* Gaveta USD */}
                  <div
                    className={`caja-card ${
                      cuadreCalc.usdExacto ? "caja-card--ok" : "caja-card--diff"
                    }`}
                  >
                    <div className="caja-card-head">
                      <div className="caja-card-title-wrap">
                        <span className="caja-card-icon caja-card-icon--solid-success">$</span>
                        <div>
                          <div className="caja-card-title">Efectivo Dólares (USD)</div>
                          <div className="caja-card-sub">Custodia física de billetes USD</div>
                        </div>
                      </div>
                      <span className={`badge ${cuadreCalc.usdExacto ? "" : "danger"}`}>
                        {cuadreCalc.usdExacto ? "✓ Cuadrado" : "! Descuadre"}
                      </span>
                    </div>

                    <div className="caja-breakdown">
                      <div className="caja-breakdown-row">
                        <span>▷ Fondo Inicial de Caja:</span>
                        <strong>{fmtUSD(cuadreCalc.fondoUSD)}</strong>
                      </div>
                      <div className="caja-breakdown-row">
                        <span>⊕ (+) Ventas Cobradas en Efectivo USD:</span>
                        <span className="caja-breakdown-val caja-breakdown-val--plus">
                          +{fmtUSD(cuadreCalc.efecUSD)}
                        </span>
                      </div>
                      <div className="caja-breakdown-row">
                        <label htmlFor="caja-vueltos-usd">⊖ (-) Vueltos / Cambios en USD:</label>
                        <input
                          id="caja-vueltos-usd"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-inline-input caja-inline-input--alert"
                          value={cashDraft.vueltosUSD}
                          onChange={(e) => updateCashAdjust({ vueltosUSD: e.target.value })}
                        />
                      </div>
                      <div className="caja-breakdown-row">
                        <label htmlFor="caja-retiros-usd">⊖ (-) Retiros parciales / Remesas:</label>
                        <input
                          id="caja-retiros-usd"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-inline-input"
                          value={cashDraft.retirosUSD}
                          onChange={(e) => updateCashAdjust({ retirosUSD: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="caja-expected">
                      <span className="caja-expected-label">MONTO ESPERADO TEÓRICO</span>
                      <span className="caja-expected-value caja-expected-value--usd">
                        {fmtUSD(cuadreCalc.esperadoUSD)}
                      </span>
                    </div>

                    <div>
                      <div className="caja-field-label-row">
                        <label htmlFor="caja-contado-usd">Efectivo Físico Contado en Gaveta:</label>
                        <span
                          className={
                            cuadreCalc.usdExacto ? "caja-status-text--ok" : "caja-status-text--diff"
                          }
                        >
                          {cuadreCalc.usdExacto
                            ? "✓ Coincidencia exacta"
                            : cuadreCalc.diffUSD.gt(0)
                              ? `Sobrante +${fmtUSD(cuadreCalc.diffUSD)}`
                              : `Faltante ${fmtUSD(cuadreCalc.diffUSD)}`}
                        </span>
                      </div>
                      <div
                        className={`caja-money-field ${
                          cuadreCalc.usdExacto ? "caja-money-field--ok" : "caja-money-field--diff"
                        }`}
                      >
                        <span className="caja-money-prefix">$</span>
                        <input
                          id="caja-contado-usd"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-money-input"
                          value={cashDraft.contadoUSD}
                          onChange={(e) =>
                            setCashDraft((prev) => ({
                              ...prev,
                              contadoUSD: e.target.value,
                              contadoUSDEditado: true,
                            }))
                          }
                          placeholder="0.00"
                        />
                        <span className="caja-money-suffix">USD</span>
                      </div>
                    </div>
                  </div>

                  {/* Gaveta VES */}
                  <div
                    className={`caja-card ${
                      cuadreCalc.vesExacto ? "caja-card--ok" : "caja-card--diff"
                    }`}
                  >
                    <div className="caja-card-head">
                      <div className="caja-card-title-wrap">
                        <span className="caja-card-icon caja-card-icon--solid-primary">Bs</span>
                        <div>
                          <div className="caja-card-title">Efectivo Bolívares (VES)</div>
                          <div className="caja-card-sub">Custodia física de papel moneda local</div>
                        </div>
                      </div>
                      <span className={`badge ${cuadreCalc.vesExacto ? "" : "danger"}`}>
                        {cuadreCalc.vesExacto ? "✓ Cuadrado" : "! Descuadre"}
                      </span>
                    </div>

                    <div className="caja-breakdown">
                      <div className="caja-breakdown-row">
                        <span>▷ Fondo Inicial de Caja:</span>
                        <strong>{fmtVES(cuadreCalc.fondoVES)}</strong>
                      </div>
                      <div className="caja-breakdown-row">
                        <span>⊕ (+) Ventas Cobradas en Efectivo VES:</span>
                        <span className="caja-breakdown-val caja-breakdown-val--plus">
                          +{fmtVES(cuadreCalc.efecVES)}
                        </span>
                      </div>
                      <div className="caja-breakdown-row">
                        <label htmlFor="caja-vueltos-ves">⊖ (-) Vueltos / Cambios en VES:</label>
                        <input
                          id="caja-vueltos-ves"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-inline-input caja-inline-input--alert"
                          value={cashDraft.vueltosVES}
                          onChange={(e) => updateCashAdjust({ vueltosVES: e.target.value })}
                        />
                      </div>
                      <div className="caja-breakdown-row">
                        <label htmlFor="caja-gastos-ves">⊖ (-) Gastos / Egresos autorizados:</label>
                        <input
                          id="caja-gastos-ves"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-inline-input"
                          value={cashDraft.gastosVES}
                          onChange={(e) => updateCashAdjust({ gastosVES: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="caja-expected">
                      <span className="caja-expected-label">MONTO ESPERADO TEÓRICO</span>
                      <span className="caja-expected-value caja-expected-value--ves">
                        {fmtVES(cuadreCalc.esperadoVES)}
                      </span>
                    </div>

                    <div>
                      <div className="caja-field-label-row">
                        <label htmlFor="caja-contado-ves">Efectivo Físico Contado en Gaveta:</label>
                        <span
                          className={
                            cuadreCalc.vesExacto ? "caja-status-text--ok" : "caja-status-text--diff"
                          }
                        >
                          {cuadreCalc.vesExacto
                            ? "✓ Coincidencia exacta"
                            : cuadreCalc.diffVES.gt(0)
                              ? `Sobrante +${fmtVES(cuadreCalc.diffVES)}`
                              : `Faltante ${fmtVES(cuadreCalc.diffVES)}`}
                        </span>
                      </div>
                      <div
                        className={`caja-money-field ${
                          cuadreCalc.vesExacto ? "caja-money-field--ok" : "caja-money-field--diff"
                        }`}
                      >
                        <span className="caja-money-prefix">Bs.</span>
                        <input
                          id="caja-contado-ves"
                          type="number"
                          min="0"
                          step="0.01"
                          className="caja-money-input"
                          value={cashDraft.contadoVES}
                          onChange={(e) =>
                            setCashDraft((prev) => ({
                              ...prev,
                              contadoVES: e.target.value,
                              contadoVESEditado: true,
                            }))
                          }
                          placeholder="0.00"
                        />
                        <span className="caja-money-suffix">VES</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sección 3: Observaciones / Descuadres */}
              <div className="form-field">
                <label htmlFor="caja-cerrar-obs">Observaciones / Descuadres</label>
                <textarea
                  id="caja-cerrar-obs"
                  className="caja-textarea"
                  value={observacionesCierre}
                  onChange={(e) => setObservacionesCierre(e.target.value)}
                  placeholder="Notas sobre diferencias, incidencias del turno..."
                />
              </div>

              {error ? (
                <div className="notice" role="alert">
                  <Info size={15} className="shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="caja-footer-bar">
                <span className="caja-irreversible">
                  <AlertTriangle size={15} className="shrink-0" />
                  Acción irreversible. Al confirmar, la caja se bloqueará inmediatamente para nuevas
                  facturaciones.
                </span>
                <div className="caja-footer-actions">
                  <Button variant="outline" onClick={() => setCerrarOpen(false)}>
                    Cancelar / Volver a Facturar
                  </Button>
                  <Button onClick={() => void cerrar()} disabled={sending}>
                    <Printer size={15} />
                    {sending ? "Cerrando turno…" : "Confirmar Cierre de Turno e Imprimir Acta"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 3: Acta de Cierre de Turno (Imprimible) */}
      <Dialog open={!!actaData} onOpenChange={(v) => { if (!v) setActaData(null); }}>
        <DialogContent className="caja-acta-modal caja-acta-print">
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>
                Acta de Cierre de Caja{" "}
                {actaData?.caja.id ? `#${actaData.caja.id.slice(0, 6)}` : ""}
              </DialogTitle>
              <span className="badge">
                <CheckCircle2 size={12} />
                Cerrada
              </span>
            </div>
            <DialogDescription>
              {empresa?.nombre ?? "WindyTech POS"} · Comprobante de arqueo y conciliación de turno
            </DialogDescription>
          </DialogHeader>

          {actaData ? (
            <div className="grid gap-4">
              <div className="detail-values">
                <div>
                  <span>Apertura</span>
                  <strong>
                    {actaData.caja.fechaApertura
                      ? new Date(actaData.caja.fechaApertura).toLocaleString("es-VE")
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>Cierre</span>
                  <strong>
                    {actaData.caja.fechaCierre
                      ? new Date(actaData.caja.fechaCierre).toLocaleString("es-VE")
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span>Monto inicial USD</span>
                  <strong>{usd(String(actaData.caja.montoInicial ?? "0"))}</strong>
                </div>
                <div>
                  <span>Monto final consolidado</span>
                  <strong>{usd(String(actaData.caja.montoFinal ?? "0"))}</strong>
                </div>
                <div>
                  <span>Efectivo USD ingresado</span>
                  <strong>{usd(String(actaData.caja.ingresosEfectivo ?? "0"))}</strong>
                </div>
                <div>
                  <span>Banco USD ingresado</span>
                  <strong>{usd(String(actaData.caja.ingresosBanco ?? "0"))}</strong>
                </div>
              </div>

              {actaData.arqueo?.["arqueo"] ? (
                <div className="caja-cash-grid">
                  <div className="caja-breakdown">
                    <strong className="text-xs">Arqueo Gaveta USD</strong>
                    <div className="caja-breakdown-row">
                      <span>Esperado:</span>
                      <strong>
                        {fmtUSD(actaData.arqueo["arqueo"]?.["usd"]?.["esperado"] ?? 0)}
                      </strong>
                    </div>
                    <div className="caja-breakdown-row">
                      <span>Contado físico:</span>
                      <strong>
                        {fmtUSD(actaData.arqueo["arqueo"]?.["usd"]?.["contado"] ?? 0)}
                      </strong>
                    </div>
                    <div className="caja-breakdown-row">
                      <span>Diferencia:</span>
                      <strong>
                        {fmtUSD(actaData.arqueo["arqueo"]?.["usd"]?.["diferencia"] ?? 0)}
                      </strong>
                    </div>
                  </div>
                  <div className="caja-breakdown">
                    <strong className="text-xs">Arqueo Gaveta VES</strong>
                    <div className="caja-breakdown-row">
                      <span>Esperado:</span>
                      <strong>
                        {fmtVES(actaData.arqueo["arqueo"]?.["ves"]?.["esperado"] ?? 0)}
                      </strong>
                    </div>
                    <div className="caja-breakdown-row">
                      <span>Contado físico:</span>
                      <strong>
                        {fmtVES(actaData.arqueo["arqueo"]?.["ves"]?.["contado"] ?? 0)}
                      </strong>
                    </div>
                    <div className="caja-breakdown-row">
                      <span>Diferencia:</span>
                      <strong>
                        {fmtVES(actaData.arqueo["arqueo"]?.["ves"]?.["diferencia"] ?? 0)}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : null}

              {Array.isArray(actaData.arqueo?.["metodosPago"]) &&
              actaData.arqueo["metodosPago"].length > 0 ? (
                <div className="caja-breakdown">
                  <strong className="text-xs">Cobros por método de pago</strong>
                  <TablaMetodosPago
                    pagos={actaData.arqueo["metodosPago"] as PagoPorMetodo[]}
                    compacto
                  />
                </div>
              ) : null}

              {actaData.caja.observaciones ? (
                <div className="caja-breakdown">
                  <strong className="text-xs">Observaciones registradas</strong>
                  <p className="m-0 text-xs text-muted-foreground whitespace-pre-wrap">
                    {actaData.caja.observaciones}
                  </p>
                </div>
              ) : null}

              <div className="form-actions no-print">
                <Button variant="outline" onClick={() => setActaData(null)}>
                  Cerrar
                </Button>
                <Button
                  onClick={() => {
                    if (typeof window !== "undefined" && typeof window.print === "function") {
                      window.print();
                    }
                  }}
                >
                  <Printer size={15} />
                  Imprimir Acta
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
