import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/privacidad")({
  head: () => gestorHead("Política de privacidad", "Política de privacidad de GestorPOS."),
  component: Page,
});
function Page() {
  return <PublicContent title="Política de privacidad" />;
}
