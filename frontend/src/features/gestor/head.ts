export function gestorHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | WindyTech POS` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | WindyTech POS` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
