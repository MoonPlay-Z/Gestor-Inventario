import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
import { BLOG_SEO, BLOG_SEO_DEFAULT, getBlogArticle } from "@/features/gestor/blog-content";

export const Route = createFileRoute("/blog_/$slug")({
  head: ({ params }) => {
    const slug = params.slug ?? "";
    const seo = BLOG_SEO[slug] ?? BLOG_SEO_DEFAULT;
    const canonical = `https://windytech.store/blog/${slug}`;
    return gestorHead(seo.title, seo.description, {
      type: "article",
      canonical,
      ogUrl: canonical,
    });
  },
  component: Page,
});

function Page() {
  const { slug } = Route.useParams();
  const article = getBlogArticle(slug ?? "");
  return (
    <PublicContent kind="article" slug={slug} title={article?.title ?? "Artículo de GestorPOS"} />
  );
}
