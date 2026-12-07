import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { API } from "@/lib/api";
import { setMonedaActual, setTasaActual, setTasaSesion } from "./money";

/**
 * Devuelve la moneda exhibida activa de la empresa de la sesión
 * ("USD" | "VES") y la sincroniza en el formateador central, de modo que al
 * pasar el switch de moneda todos los módulos muestren BS (VES) o USD.
 * También publica la tasa de la empresa como respaldo para la conversión.
 */
export function useMonedaExhibicion(): string {
  const { empresa } = useAuth();
  const moneda = (empresa?.monedaExhibicion ?? "USD") as string;
  const tasaSesion = empresa?.tasaDolar ?? null;
  useEffect(() => {
    setMonedaActual(moneda);
    setTasaSesion(tasaSesion);
  }, [moneda, tasaSesion]);
  return moneda;
}

/**
 * Devuelve la tasa vigente (Bs por unidad de la base) y la sincroniza en el
 * formateador central, para que al exhibir en BS se convierta con la tasa
 * correcta (Bs = monto × tasa).
 */
export function useTasaExhibida(): number | null {
  const { data } = useQuery({ queryKey: ["tasa"], queryFn: () => API.getTasa() });
  const tasa = Number((data as { tasa?: number | string | null } | undefined)?.tasa ?? 0);
  useEffect(() => {
    if (tasa > 0) setTasaActual(tasa);
  }, [tasa]);
  return tasa;
}
