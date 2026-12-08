export type GestorHeadOpts = {
  /** URL canónica absoluta (sin slash final final duplicado). */
  canonical?: string;
  /** URL OG; si no se pasa, usa canonical. */
  ogUrl?: string;
  /** Tipo OG alternativo: "website" (default) o "article". */
  type?: "website" | "article";
  /** Imagen OG absoluta (1200x630 recomendado). Se emite og:image + twitter:image. */
  ogImage?: string;
};

export const OG_IMAGE_DEFAULT = "https://windytech.store/og-image.png";

export function gestorHead(title: string, description: string, opts: GestorHeadOpts = {}) {
  const canonical = opts.canonical;
  const ogUrl = opts.ogUrl ?? canonical;
  const ogImage = opts.ogImage ?? OG_IMAGE_DEFAULT;
  const meta: Array<Record<string, string>> = [
    { title: `${title} | WindyTech POS` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | WindyTech POS` },
    { property: "og:description", content: description },
    { property: "og:type", content: opts.type ?? "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { property: "og:image", content: ogImage },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: `${title} | WindyTech POS` },
    { name: "twitter:image", content: ogImage },
  ];
  if (ogUrl) meta.push({ property: "og:url", content: ogUrl });
  return {
    meta,
    ...(canonical ? { links: [{ rel: "canonical", href: canonical }] } : {}),
  };
}
