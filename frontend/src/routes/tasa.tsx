import { createFileRoute } from "@tanstack/react-router";
import { RatePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/tasa")({
  head: () => gestorHead("Tasa de cambio", "Consulta y configuración de la tasa por empresa."),
  component: Page,
});
function Page() {
  return <RatePage />;
}
