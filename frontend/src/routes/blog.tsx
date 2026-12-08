import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/blog")({
  head: () =>
    gestorHead("Noticias y novedades", "Novedades y noticias de WindyTech POS para emprendedores y PyMEs.", {
      canonical: "https://windytech.store/blog",
      ogUrl: "https://windytech.store/blog",
    }),
  component: Page,
});
function Page() {
  return <PublicContent kind="blog" title="Noticias y novedades" />;
}
