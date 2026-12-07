import { createFileRoute } from "@tanstack/react-router";
import { CashPage } from "@/features/gestor/caja";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/caja")({
  head: () => gestorHead("Caja", "Turnos, movimientos y cierres de caja por moneda."),
  component: Page,
});
function Page() {
  return <CashPage />;
}
