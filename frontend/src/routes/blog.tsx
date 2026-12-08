import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/blog")({
  head: () =>
    gestorHead(
      "Noticias y guías de WindyTech POS",
      "Noticias y guías de WindyTech POS sobre ventas, inventario, facturación y caja para PyMEs en Venezuela. Lee nuestros artículos y aplica cada flujo a tu negocio.",
      {
        canonical: "https://windytech.store/blog",
        ogUrl: "https://windytech.store/blog",
      },
    ),
  component: Page,
});
function Page() {
  return <PublicContent kind="blog" title="Noticias y novedades" />;
}
