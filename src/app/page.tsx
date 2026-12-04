import { ArrowRight } from "lucide-react";
import { Brand } from "../components/brand";
import { ButtonLink } from "../components/ui";

export default function Home() {
  return (
    <main className="garage-intro relative isolate grid min-h-svh items-center overflow-hidden">
      <div className="intro-content relative mx-auto w-full max-w-6xl px-6 py-16 sm:px-12 lg:px-16">
        <h1 className="intro-brand mb-8 sm:mb-10">
          <Brand />
        </h1>
        <p className="intro-slogan max-w-2xl font-heading text-2xl font-semibold tracking-tight text-balance sm:text-4xl">
          Sua moto. Seus custos. Seu controle.
        </p>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          Gestão pessoal de veículos, manutenção, custos e inventário.
        </p>
        <ButtonLink href="/visao-geral" variant="primary" className="mt-7">
          Abrir visão geral <ArrowRight size={17} aria-hidden="true" />
        </ButtonLink>
      </div>
    </main>
  );
}
