import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function ButtonLink({
  variant = "secondary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  return (
    <Link className={`button button--${variant} ${className}`} {...props} />
  );
}

export function IconButton({
  className = "",
  ...props
}: ComponentProps<"button"> & { "aria-label": string }) {
  return (
    <button
      type="button"
      className={`button button--icon ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`panel ${className}`} {...props} />;
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "info" | "error" | "success";
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function PageHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={25} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}

export function Indicator({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
}) {
  return (
    <div className="panel indicator">
      <dt>
        <Icon size={18} aria-hidden="true" />
        {label}
      </dt>
      <dd>
        {value ? (
          <span>{value}</span>
        ) : (
          <>
            <span aria-hidden="true">—</span>
            <small>Sem registros</small>
          </>
        )}
      </dd>
    </div>
  );
}
