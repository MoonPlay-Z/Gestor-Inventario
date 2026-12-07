import { createFileRoute } from "@tanstack/react-router";
import { InicioPage } from "@/features/gestor/inicio";
import { gestorHead } from "@/features/gestor/head";

export const Route = createFileRoute("/inicio")({
  head: () => gestorHead("Inicio", "Selecciona un módulo para comenzar tu jornada."),
  component: Page,
});

function Page() {
  return <InicioPage />;
}
