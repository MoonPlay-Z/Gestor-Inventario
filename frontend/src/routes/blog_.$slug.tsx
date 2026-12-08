import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
import { getBlogArticle } from "@/features/gestor/blog-content";
export const Route = createFileRoute("/blog_/$slug")({
  head: () =>
    gestorHead("Artículo de GestorPOS", "Novedades, análisis y guías de WindyTech POS.", {
      type: "article",
      canonical: "https://windytech.store/blog",
      ogUrl: "https://windytech.store/blog",
    }),
  component: Page,
});
function Page() {
  const { slug } = Route.useParams();
  const article = getBlogArticle(slug ?? "");
  return (
    <PublicContent kind="article" slug={slug} title={article?.title ?? "Artículo de GestorPOS"} />
  );
}
