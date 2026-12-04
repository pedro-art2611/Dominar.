"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Brand } from "../brand";
import { IconButton } from "../ui";
import { AppNavigation } from "./app-navigation";

export function MobileNavigation() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialog.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="mobile-navigation">
      <IconButton
        aria-label="Abrir navegação"
        aria-haspopup="dialog"
        aria-controls="navigation-drawer"
        onClick={() => dialog.current?.showModal()}
      >
        <Menu size={22} aria-hidden="true" />
      </IconButton>
      <dialog
        ref={dialog}
        id="navigation-drawer"
        className="mobile-drawer"
        aria-label="Navegação"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="drawer-content">
          <header className="drawer-header">
            <Brand />
            <form method="dialog">
              <IconButton aria-label="Fechar navegação" type="submit">
                <X size={22} aria-hidden="true" />
              </IconButton>
            </form>
          </header>
          <AppNavigation onNavigate={() => dialog.current?.close()} />
        </div>
      </dialog>
    </div>
  );
}
