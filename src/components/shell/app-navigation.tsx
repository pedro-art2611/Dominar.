"use client";

import {
  ArrowUpRight,
  BarChart3,
  ClipboardList,
  FlaskConical,
  Fuel,
  LayoutDashboard,
  Package,
  Wallet,
  Shield,
  Wrench,
  Layers,
  Warehouse,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/visao-geral", label: "Visão geral", icon: LayoutDashboard },
  { href: "/garagem", label: "Garagem", icon: Warehouse },
  {
    href: "/planejamento",
    label: "Planejamento",
    icon: ClipboardList,
    privateOnly: true,
  },
  {
    href: "/inventario",
    label: "Inventário",
    icon: Package,
    privateOnly: true,
  },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, privateOnly: true },
  { href: "/utilizacao", label: "Utilização", icon: Fuel, privateOnly: true },
  {
    href: "/manutencoes",
    label: "Manutenções",
    icon: Wrench,
    privateOnly: true,
  },
  {
    href: "/componentes",
    label: "Componentes",
    icon: Layers,
    privateOnly: true,
  },
  {
    href: "/seguro-documentacao",
    label: "Seguro e documentação",
    icon: Shield,
    privateOnly: true,
  },
  {
    href: "/relatorios",
    label: "Relatórios",
    icon: BarChart3,
    privateOnly: true,
  },
  { href: "/demonstracao", label: "Demonstração", icon: FlaskConical },
];

export function AppNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação principal" className="shell-nav">
      <ul>
        {destinations
          .filter(
            (destination) =>
              pathname !== "/demonstracao" || !destination.privateOnly,
          )
          .map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={
                  pathname === href || pathname.startsWith(href + "/")
                    ? "page"
                    : undefined
                }
                onNavigate={onNavigate}
              >
                <Icon size={19} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
      </ul>
      <hr />
      <Link href="/" className="shell-home-link" onNavigate={onNavigate}>
        <ArrowUpRight size={18} aria-hidden="true" />
        Página inicial
      </Link>
    </nav>
  );
}
