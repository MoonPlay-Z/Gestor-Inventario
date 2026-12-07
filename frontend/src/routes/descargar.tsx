import { createFileRoute } from "@tanstack/react-router";
import { DownloadPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/descargar")({
  head: () => gestorHead("Aplicación Android", "Disponibilidad de la aplicación móvil GestorPOS."),
  component: Page,
});
function Page() {
  return <DownloadPage />;
}
