import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/blog_/$slug")({
  head: () => gestorHead("Artículo de GestorPOS", "Artículo de GestorPOS de GestorPOS."),
  component: Page,
});
function Page() {
  return <PublicContent title="Artículo de GestorPOS" />;
}
