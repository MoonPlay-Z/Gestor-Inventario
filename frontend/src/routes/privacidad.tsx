import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/privacidad")({
  head: () =>
    gestorHead("Política de privacidad", "Cómo WindyTech POS recopila, usa y protege los datos de tus clientes y ventas.", {
      canonical: "https://windytech.store/privacidad",
      ogUrl: "https://windytech.store/privacidad",
    }),
  component: Page,
});
function Page() {
  return <PublicContent title="Política de privacidad" />;
}
