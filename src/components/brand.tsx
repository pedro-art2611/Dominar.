import Image from "next/image";

export function Brand({ variant = "full" }: { variant?: "full" | "compact" }) {
  return (
    <span className="brand">
      <span className="sr-only">Dominar.</span>
      <Image src="/icon.svg" alt="" width={60} height={36} loading="eager" />
      {variant === "full" && (
        <span className="brand-wordmark" aria-hidden="true">
          Dominar
          <span className="brand-dot" />
        </span>
      )}
    </span>
  );
}
