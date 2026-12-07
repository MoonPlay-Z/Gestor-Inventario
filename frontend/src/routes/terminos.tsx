import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/terminos")({
  head: () => gestorHead("Términos y condiciones", "Términos y condiciones de GestorPOS."),
  component: Page,
});
function Page() {
  return <PublicContent title="Términos y condiciones" />;
}
