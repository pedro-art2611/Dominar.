import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "../../components/brand";
import { getAuth, readSession } from "../../lib/auth/server";
import { SignInForm } from "./sign-in-form";
import "./login.css";

export const metadata: Metadata = {
  title: "Entrar | Dominar.",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ motivo?: string }>;
}) {
  const [session, { motivo }] = await Promise.all([
    readSession(),
    searchParams,
  ]);
  if (session.status === "authenticated") redirect("/visao-geral");

  const available = Boolean(getAuth());
  const expired = motivo === "sessao" || session.status === "expired";
  const message = !available
    ? "O acesso pessoal ainda não foi configurado neste ambiente. A demonstração está disponível."
    : session.status === "unavailable" || motivo === "indisponivel"
      ? "O acesso está temporariamente indisponível. Tente novamente em instantes."
      : expired
        ? "Sua sessão expirou ou ficou inválida. Entre novamente para continuar."
        : undefined;

  return (
    <main className="garage-intro login-screen relative isolate grid min-h-svh place-items-center">
      <section className="login-panel" aria-labelledby="login-title">
        <Link href="/" className="inline-flex">
          <Brand />
        </Link>
        <h1 id="login-title">Entrar no Dominar.</h1>
        <p className="login-description">Acesse sua garagem pessoal.</p>
        {message && (
          <p className="login-note" role="status">
            {message}
          </p>
        )}
        <SignInForm available={available} />
        <Link href="/demonstracao" className="login-demo">
          Explorar a demonstração
        </Link>
      </section>
    </main>
  );
}
