import { createFileRoute } from "@tanstack/react-router";
import { VisorPrecios } from "@/features/gestor/visor";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/visor")({
  head: () => gestorHead("Visor de precios", "Consulta de precios en USD y Bs. por código o categoría."),
  component: Page,
});
function Page() {
  return <VisorPrecios />;
}
