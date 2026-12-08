import { createFileRoute } from "@tanstack/react-router";
import { PublicContent } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/terminos")({
  head: () =>
    gestorHead("Términos y condiciones", "Términos y condiciones de uso de WindyTech POS, suscripciones y pagos.", {
      canonical: "https://windytech.store/terminos",
      ogUrl: "https://windytech.store/terminos",
    }),
  component: Page,
});
function Page() {
  return <PublicContent title="Términos y condiciones" />;
}
