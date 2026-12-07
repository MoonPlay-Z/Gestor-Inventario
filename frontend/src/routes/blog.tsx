import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/blog")({
  head: () => gestorHead("Noticias", "Noticias de GestorPOS."),
  component: Page,
});
function Page() {
  return <PublicContent title="Noticias" />;
}
