import { createFileRoute } from "@tanstack/react-router";
import { Reports } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/ganancias")({
  head: () => gestorHead("Ganancias", "Ingresos sin IVA y costo histórico de ventas."),
  component: Page,
});
function Page() {
  return <Reports profits />;
}
