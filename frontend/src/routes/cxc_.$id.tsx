import { createFileRoute } from "@tanstack/react-router";
import { Receivables } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/cxc_/$id")({
  head: () => gestorHead("Detalle de cuenta", "Detalle de saldo y gestiones de cobranza."),
  component: Page,
});
function Page() {
  const { id } = Route.useParams();
  return <Receivables detail id={id} />;
}
