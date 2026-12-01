import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/features/gestor/screens";
import { gestorHead } from "@/features/gestor/head";

export const Route = createFileRoute("/inicio")({
  head: () => gestorHead("Inicio", "Selecciona un módulo para comenzar tu jornada."),
  component: Page,
});

function Page() {
  return <HomePage />;
}
