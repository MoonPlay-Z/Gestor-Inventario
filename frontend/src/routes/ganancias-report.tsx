import { createFileRoute } from "@tanstack/react-router";
import { Reports } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/ganancias-report")({
  head: () => gestorHead("Reporte de ganancias", "Análisis de ganancias con costos históricos."),
  component: Page,
});
function Page() {
  return <Reports profits />;
}
