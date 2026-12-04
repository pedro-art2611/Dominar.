import Image from "next/image";

export default function Home() {
  return (
    <main className="garage-intro relative isolate grid min-h-svh items-center overflow-hidden">
      <div className="intro-content relative mx-auto w-full max-w-6xl px-6 py-16 sm:px-12 lg:px-16">
        <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-4 sm:mb-10 sm:gap-x-9">
          <span className="brand-icon">
            <Image
              src="/icon.svg"
              alt=""
              width={60}
              height={36}
              loading="eager"
            />
          </span>
          <h1 className="brand-wordmark" aria-label="Dominar.">
            Dominar<span className="brand-dot">.</span>
          </h1>
        </div>
        <p className="intro-slogan max-w-2xl text-balance font-heading text-2xl font-semibold tracking-tight sm:text-4xl">
          Sua moto. Seus custos. Seu controle.
        </p>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
          Gestão pessoal de veículos, manutenção, custos e inventário.
        </p>
      </div>
    </main>
  );
}
