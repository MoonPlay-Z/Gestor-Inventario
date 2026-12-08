import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Landmark,
  Package,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BLOG_ARTICLES } from "./blog-content";

type Feature = {
  icon: LucideIcon;
  title: string;
  text: string;
};

const FEATURES: readonly Feature[] = [
  {
    icon: ShoppingCart,
    title: "Punto de venta unificado",
    text: "La venta, el descuento de stock y la factura se registran en una sola transacción: no hay carrito que diverge del inventario.",
  },
  {
    icon: Package,
    title: "Inventario en tiempo real",
    text: "Control por unidades o por peso (kilos/gramos), con el precio real del producto valorado automáticamente.",
  },
  {
    icon: ReceiptText,
    title: "Facturación dual",
    text: "Ventas en dólares y bolívares, financiamiento en cuotas y cuentas por cobrar con abonos normalizados a la moneda base.",
  },
  {
    icon: Landmark,
    title: "Control de caja",
    text: "Arqueos por método de pago y moneda, conciliación diaria y desglose de ingresos por turno.",
  },
  {
    icon: Smartphone,
    title: "App móvil",
    text: "El cajero opera el catálogo, el escaneo y los cobros desde el campo, con modo offline y sincronización al volver.",
  },
  {
    icon: ShieldCheck,
    title: "Seguridad por roles",
    text: "EMPRESA, CAJA, INVENTARIO y VISOR con permisos granulares sobre el mismo flujo de ventas.",
  },
];

export function Landing() {
  const articulos = BLOG_ARTICLES.slice(0, 3);

  return (
    <div className="landing">
      {/* Hero */}
      <section className="panel landing-hero">
        <span className="badge neutral">POS para PyMEs en Venezuela</span>
        <h1>Ventas, inventario y facturación en un solo lugar.</h1>
        <p>
          GestorPOS centraliza el punto de venta, el control de existencias y la facturación en una
          sola plataforma. Opera en dólares y bolívares con la tasa de cambio correcta y deja un
          historial de caja auditable por turno.
        </p>
        <div className="landing-hero-actions">
          <Button asChild>
            <Link to="/registro">Crear cuenta</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/descargar">
              Descargar la app <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="landing-features">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="landing-feature">
            <feature.icon className="text-primary" size={22} />
            <h2>{feature.title}</h2>
            <p>{feature.text}</p>
          </article>
        ))}
      </section>

      {/* CTA */}
      <section className="panel landing-cta">
        <div>
          <h2>Da el primer paso a la gestión unificada</h2>
          <p>
            Registra tu empresa, completa la suscripción inicial de prueba y empieza a emitir
            ventas con control de stock, facturación dual y caja por turno.
          </p>
        </div>
        <div className="landing-cta-actions">
          <Button asChild>
            <Link to="/registro">Empezar ahora</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/pagos-saas">Ver planes</Link>
          </Button>
        </div>
      </section>

      {/* Blog teaser */}
      <section className="panel landing-blog">
        <div className="landing-blog-header">
          <div className="flex items-center gap-2">
            <BookOpen className="text-primary" size={18} />
            <h2>Novedades y análisis</h2>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/blog">
              Ver todas <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="landing-blog-list">
          {articulos.map((article) => (
            <Link
              key={article.slug}
              to="/blog/$slug"
              params={{ slug: article.slug }}
              className="landing-article group"
            >
              <div className="landing-article-body">
                <span className="badge neutral">{article.category}</span>
                <h3>{article.title}</h3>
                <p>{article.subtitle}</p>
              </div>
              <ArrowRight className="mt-1 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
