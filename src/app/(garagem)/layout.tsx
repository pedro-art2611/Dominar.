import { ArrowRight, Warehouse } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "../../components/brand";
import { AppNavigation } from "../../components/shell/app-navigation";
import { MobileNavigation } from "../../components/shell/mobile-navigation";
import { VehicleMenu } from "../../components/shell/vehicle-menu";
import "./shell.css";

export default function GarageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <aside className="desktop-sidebar">
        <Link href="/" className="sidebar-brand">
          <Brand />
        </Link>
        <div className="sidebar-content">
          <div className="sidebar-garage">
            <p className="section-label">
              <span className="context-real">Garagem ativa</span>
              <span className="context-demo">Garagem real</span>
            </p>
            <Link href="/garagem" className="vehicle-link">
              <span className="vehicle-icon">
                <Warehouse size={20} aria-hidden="true" />
              </span>
              <span>
                <strong>Minha garagem</strong>
                <small>Nenhum veículo</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <AppNavigation />
        </div>
      </aside>
      <div className="shell-workspace">
        <header className="shell-header">
          <div className="header-leading">
            <MobileNavigation />
            <Link href="/" className="mobile-brand">
              <Brand variant="compact" />
            </Link>
            <span className="header-context">
              <span className="context-real">Minha garagem</span>
              <span className="context-demo">Painel demonstrativo</span>
            </span>
          </div>
          <VehicleMenu />
        </header>
        <main id="conteudo" tabIndex={-1} className="shell-main">
          {children}
        </main>
      </div>
    </div>
  );
}
