import { createFileRoute } from "@tanstack/react-router";
import { Receivables } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/cxc")({
  head: () =>
    gestorHead("Cuentas por cobrar", "Seguimiento de ventas financiadas y saldos pendientes."),
  component: Page,
});
function Page() {
  return <Receivables />;
}
