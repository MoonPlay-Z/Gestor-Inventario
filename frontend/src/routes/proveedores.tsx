import { createFileRoute } from "@tanstack/react-router";
import { SuppliersPage } from "@/features/gestor/screens";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/proveedores")({
  head: () => gestorHead("Proveedores", "Directorio de proveedores y compras en GestorPOS."),
  component: Page,
});
function Page() {
  return <SuppliersPage />;
}