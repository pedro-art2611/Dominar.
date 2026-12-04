"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setBusy(true);
    setError(false);

    try {
      const response = await fetch("/api/auth/sign-out", { method: "POST" });
      if (response.ok) {
        // A troca de sessão descarta o cache de navegação das páginas privadas.
        window.location.replace("/login");
        return;
      }
    } catch {
      // A sessão permanece como está se o servidor não puder encerrar o acesso.
    }

    setError(true);
    setBusy(false);
  }

  return (
    <div className="session-action">
      <button
        type="button"
        className="button button--secondary"
        aria-label="Sair da conta"
        aria-busy={busy}
        onClick={signOut}
        disabled={busy}
      >
        <LogOut size={17} aria-hidden="true" /> {busy ? "Saindo…" : "Sair"}
      </button>
      {error && <p role="alert">Não foi possível sair. Tente novamente.</p>}
    </div>
  );
}
