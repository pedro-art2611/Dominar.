"use client";

import { ArrowRight } from "lucide-react";
import { useState, type FormEvent } from "react";

export function SignInForm({ available }: { available: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!available || busy) return;

    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email")).trim().toLowerCase(),
          password: String(data.get("password")),
        }),
      });

      if (response.ok) {
        window.location.replace("/visao-geral");
        return;
      }

      setError(
        response.status === 429
          ? "Muitas tentativas. Aguarde um minuto antes de tentar novamente."
          : response.status >= 500
            ? "O acesso está temporariamente indisponível. Tente novamente em instantes."
            : "E-mail ou senha inválidos.",
      );
    } catch {
      setError(
        "O acesso está temporariamente indisponível. Tente novamente em instantes.",
      );
    }

    setBusy(false);
  }

  return (
    <form
      className="login-form"
      method="post"
      onSubmit={submit}
      aria-busy={busy}
    >
      <label htmlFor="login-email">E-mail</label>
      <input
        id="login-email"
        name="email"
        type="email"
        autoComplete="username"
        maxLength={254}
        required
        disabled={!available || busy}
      />
      <label htmlFor="login-password">Senha</label>
      <input
        id="login-password"
        name="password"
        type="password"
        autoComplete="current-password"
        maxLength={128}
        required
        disabled={!available || busy}
      />
      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="button button--primary"
        disabled={!available || busy}
      >
        {busy ? "Entrando…" : "Entrar"}{" "}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
    </form>
  );
}
